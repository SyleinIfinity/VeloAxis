"""Serialize turns per conversation, with a separate retry key for initial sends."""

from collections.abc import Callable
from datetime import UTC, datetime, timedelta
from uuid import UUID

from fastapi import HTTPException
from sqlalchemy import func, select
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.modules.chatbot.advice import (
    advise,
    ambiguous_activity,
    prohibited,
    report_question,
)
from app.modules.chatbot.models import ChatMessage, ChatSession
from app.modules.chatbot.schemas import (
    AdminChatRequest,
    ChatHistoryMessage,
    ChatRequest,
    ChatResponse,
)
from app.modules.reporting.service import get_admin_chat_stats
from app.modules.users.models import Customer, InternalAccount


def owned(
    db: Session,
    session_id: UUID,
    actor: Customer | InternalAccount | None,
    guest: str | None = None,
    *,
    lock: bool = False,
) -> ChatSession:
    session = db.get(ChatSession, session_id, with_for_update=lock or None)
    if (
        session
        and session.status == "ACTIVE"
        and session.expires_at > datetime.now(UTC)
    ):
        if isinstance(actor, InternalAccount):
            if session.scope == "ADMIN" and session.internal_account_id == actor.id:
                return session
        elif session.scope == "USER":
            if actor and session.customer_id == actor.id:
                return session
            if not actor and guest and session.guest_token_hash == guest:
                return session
    raise HTTPException(404, "Không tìm thấy phiên hội thoại.")


def history(db: Session, session: ChatSession) -> list[ChatHistoryMessage]:
    rows = db.scalars(
        select(ChatMessage)
        .where(ChatMessage.session_id == session.id)
        .order_by(ChatMessage.id)
    )
    return [
        ChatHistoryMessage.model_validate(row, from_attributes=True) for row in rows
    ]


def archive(db: Session, session: ChatSession) -> None:
    session.status = "ARCHIVED"
    db.commit()


def _existing_session(
    db: Session,
    payload: ChatRequest,
    actor: Customer | InternalAccount | None,
    guest: str | None,
) -> ChatSession | None:
    if payload.session_id:
        return owned(db, payload.session_id, actor, guest, lock=True)
    admin = isinstance(actor, InternalAccount)
    scope = "ADMIN" if admin else "USER"
    if not actor and not guest:
        raise HTTPException(401, "Phiên không hợp lệ.")
    if payload.request_id:
        # No session ID yet. Lock only the owner's first-send key across workers.
        key = f"{scope}:{actor.id if actor else guest}:{payload.request_id}"
        db.execute(select(func.pg_advisory_xact_lock(func.hashtextextended(key, 0))))
        owner = (
            ChatSession.internal_account_id == actor.id
            if admin
            else (
                ChatSession.customer_id == actor.id
                if actor
                else ChatSession.guest_token_hash == guest
            )
        )
        previous = db.scalar(
            select(ChatSession.id).where(
                owner,
                ChatSession.scope == scope,
                ChatSession.context["first_request"].as_string() == payload.request_id,
            )
        )
        if previous:
            return owned(db, previous, actor, guest, lock=True)
    return None


def _create_session(
    db: Session,
    payload: ChatRequest,
    actor: Customer | InternalAccount | None,
    guest: str | None,
) -> ChatSession:
    admin = isinstance(actor, InternalAccount)
    session = ChatSession(
        scope="ADMIN" if admin else "USER",
        internal_account_id=actor.id if admin else None,
        customer_id=actor.id if actor and not admin else None,
        guest_token_hash=None if actor else guest,
        title=payload.message[:200],
        context={"first_request": payload.request_id},
        expires_at=datetime.now(UTC) + timedelta(days=30),
    )
    db.add(session)
    db.flush()
    return session


def _check_turn(
    db: Session,
    payload: ChatRequest,
    actor: Customer | InternalAccount | None,
    guest: str | None,
) -> tuple[ChatSession | None, ChatResponse | None]:
    """Lock an existing conversation or the first request key before checking limits."""
    session = _existing_session(db, payload, actor, guest)
    if session is None:
        return None, None
    request = payload.request_id
    filters = payload.model_dump(mode="json").get("report")
    if request:
        previous = {
            m.role: m
            for m in db.scalars(
                select(ChatMessage).where(
                    ChatMessage.session_id == session.id,
                    ChatMessage.request_id == request,
                )
            )
        }
        if previous:
            question = previous.get("USER")
            answer = previous.get("ASSISTANT")
            if (
                not question
                or question.content != payload.message
                or (question.references or {}).get("report") != filters
                or not answer
            ):
                raise HTTPException(409, "Yêu cầu trùng mã hoặc chưa hoàn tất.")
            return session, ChatResponse(
                session_id=session.id, reply=answer.content, **answer.references
            )
    recent = db.scalar(
        select(func.count())
        .select_from(ChatMessage)
        .where(
            ChatMessage.session_id == session.id,
            ChatMessage.role == "USER",
            ChatMessage.created_at >= datetime.now(UTC) - timedelta(minutes=1),
        )
    )
    if recent and recent >= 10:
        raise HTTPException(429, "Vui lòng đợi một phút rồi thử lại.")
    return session, None


def chat(
    db: Session,
    payload: ChatRequest,
    actor: Customer | InternalAccount | None,
    guest: str | None = None,
    *,
    classifier: Callable[[str], str] | None = None,
    reauthenticate: Callable[[], Customer] | None = None,
) -> ChatResponse:
    try:
        session, replay = _check_turn(db, payload, actor, guest)
        if replay:
            return replay

        hint = ""
        if (
            classifier
            and not isinstance(actor, InternalAccount)
            and (activity := ambiguous_activity(payload.message))
        ):
            # Drop the read transaction, including row and advisory locks. A turn
            # may finish, be archived, or exhaust the quota during inference.
            owner_id = actor.id if actor else None
            db.rollback()
            hint = classifier(activity)
            if owner_id:
                if not reauthenticate:
                    raise HTTPException(401, "Vui lòng đăng nhập lại.")
                actor = reauthenticate()
                if actor.id != owner_id:
                    raise HTTPException(401, "Phiên đăng nhập đã thay đổi.")
            session, replay = _check_turn(db, payload, actor, guest)
            if replay:
                return replay

        if session is None:
            session = _create_session(db, payload, actor, guest)
        return _respond(db, session, payload, actor, hint)
    except SQLAlchemyError:
        db.rollback()
        raise HTTPException(
            503, "Chưa tra cứu được dữ liệu. Vui lòng thử lại."
        ) from None


def _respond(
    db: Session,
    session: ChatSession,
    payload: ChatRequest,
    actor: Customer | InternalAccount | None,
    hint: str,
) -> ChatResponse:
    request = payload.request_id
    filters = payload.model_dump(mode="json").get("report")
    now = datetime.now(UTC)
    if prohibited(payload.message) or (
        isinstance(actor, InternalAccount) and not report_question(payload.message)
    ):
        result = ChatResponse(
            session_id=session.id,
            queried_at=now,
            reply="Tôi không thể cung cấp dữ liệu riêng hoặc thực hiện yêu cầu này.",
        )
    elif isinstance(actor, InternalAccount) and isinstance(payload, AdminChatRequest):
        stats = get_admin_chat_stats(db, admin=actor, query=payload.report)
        result = ChatResponse(
            session_id=session.id,
            queried_at=stats["as_of"],
            stats=stats,
            sources=["reporting.get_admin_summary"],
            reply=f"{stats['total_orders']} đơn hàng, đã thu {stats['paid_revenue_vnd']:,} ₫, {stats['low_stock_skus']} SKU sắp hết.",
        )
    else:
        result = advise(db, session, payload.message, hint)
    db.add_all(
        [
            ChatMessage(
                session_id=session.id,
                role="USER",
                content=payload.message,
                request_id=request,
                references={"report": filters} if filters else None,
            ),
            ChatMessage(
                session_id=session.id,
                role="ASSISTANT",
                content=result.reply,
                request_id=request,
                references=result.model_dump(
                    mode="json", exclude={"session_id", "reply"}
                ),
            ),
        ]
    )
    db.commit()
    return result
