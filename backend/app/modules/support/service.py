from dataclasses import dataclass
from datetime import UTC, datetime
from uuid import UUID

from fastapi import HTTPException
from sqlalchemy import Select, func, select, update
from sqlalchemy.orm import Session

from app.core.codes import next_conversation_code
from app.modules.audit.models import record_audit
from app.modules.support import repository
from app.modules.support import schemas as s
from app.modules.support.models import SupportAssignment as Assignment
from app.modules.support.models import SupportConversation as Conversation
from app.modules.support.models import SupportMessage as Message
from app.modules.users.models import InternalAccount


@dataclass(frozen=True)
class Actor:
    role: str
    id: UUID | None
    guest: str | None = None


def current(db: Session, c: Conversation) -> Assignment | None:
    return db.scalar(
        select(Assignment).where(
            Assignment.conversation_id == c.id, Assignment.ended_at.is_(None)
        )
    )


def audit(
    db: Session, actor: Actor, c: Conversation, action: str, reason: str | None = None
) -> None:
    record_audit(
        db,
        actor_type="INTERNAL",
        internal_account_id=actor.id,
        actor_role=actor.role,
        action=action,
        entity_type="SUPPORT_CONVERSATION",
        entity_id=str(c.id),
        reason=reason,
    )


def view(db: Session, c: Conversation, actor: Actor) -> s.Conversation:
    assignment = current(db, c)
    staff = db.get(InternalAccount, assignment.staff_id) if assignment else None
    unread = db.scalar(
        select(func.count())
        .select_from(Message)
        .where(
            Message.conversation_id == c.id,
            Message.sender_type != actor.role,
            Message.read_at.is_(None),
        )
    )
    return s.Conversation(
        id=c.id,
        conversation_code=c.conversation_code,
        status=c.status,
        version=c.version,
        staff_name=staff.full_name if staff else None,
        unread=unread or 0,
    )


def finish(db: Session, c: Conversation, actor: Actor) -> s.Conversation:
    db.flush()
    result = view(db, c, actor)
    db.commit()
    return result


def start(db: Session, actor: Actor, body: s.Start) -> s.Conversation:
    c = Conversation(
        conversation_code=next_conversation_code(db),
        customer_id=actor.id,
        guest_token_hash=actor.guest,
        chat_session_id=body.chat_session_id,
    )
    db.add(c)
    return finish(db, c, actor)


def visible(actor: Actor) -> Select[tuple[Conversation]]:
    query = select(Conversation)
    if actor.role == "STAFF":
        mine = select(Assignment.conversation_id).where(
            Assignment.staff_id == actor.id, Assignment.ended_at.is_(None)
        )
        return query.where(
            (Conversation.status == "WAITING") | Conversation.id.in_(mine)
        )
    if actor.role == "ADMIN":
        return query
    if actor.id:
        return query.where(Conversation.customer_id == actor.id)
    if not actor.guest:
        return query.where(False)
    return query.where(Conversation.guest_token_hash == actor.guest)


def listing(
    db: Session,
    actor: Actor,
    status: s.ConversationStatus | None,
    *,
    page: int | None = None,
    page_size: int | None = None,
) -> s.ConversationPage | list[s.Conversation]:
    query = visible(actor)
    if status:
        query = query.where(Conversation.status == status)
    legacy = page is None and page_size is None
    result = repository.conversation_page(
        db,
        query,
        actor.role,
        page=page or 1,
        page_size=page_size or (100 if legacy else 20),
        waiting=status == "WAITING",
        legacy=legacy,
    )
    return result.items if legacy else result


def accessible(db: Session, actor: Actor, key: UUID) -> Conversation:
    c = db.scalar(visible(actor).where(Conversation.id == key).with_for_update())
    if not c or actor.role == "STAFF" and c.status != "ACTIVE":
        raise HTTPException(404, "Không tìm thấy cuộc tư vấn.")
    if actor.role == "STAFF":
        assignment = current(db, c)
        if not assignment or assignment.staff_id != actor.id:
            raise HTTPException(404, "Không tìm thấy cuộc tư vấn.")
    return c


def active_staff(db: Session, key: UUID) -> None:
    staff = db.get(
        InternalAccount, key, with_for_update={"read": True}, populate_existing=True
    )
    if not staff or staff.role_code != "STAFF" or staff.status != "ACTIVE":
        raise HTTPException(409, "Nhân viên không hoạt động.")


def assign(
    db: Session, actor: Actor, key: UUID, staff_id: UUID, version: int, reason: str
) -> s.Conversation:
    active_staff(db, staff_id)
    c = db.get(Conversation, key, with_for_update=True)
    if not c:
        raise HTTPException(404, "Không tìm thấy cuộc tư vấn.")
    if (
        c.version != version
        or c.status == "CLOSED"
        or actor.role == "STAFF"
        and c.status != "WAITING"
    ):
        raise HTTPException(409, "Cuộc tư vấn đã thay đổi.")
    old = current(db, c)
    if old:
        old.ended_at = datetime.now(UTC)
        old.end_reason = reason
        db.flush()
    c.version += 1
    c.status = "ACTIVE"
    db.add(Assignment(conversation_id=c.id, staff_id=staff_id, assigned_by=actor.id))
    audit(db, actor, c, "SUPPORT_ASSIGN", reason)
    return finish(db, c, actor)


def requeue(db: Session, staff_id: UUID, reason: str) -> None:
    query = (
        select(Conversation)
        .join(Assignment)
        .where(
            Conversation.status == "ACTIVE",
            Assignment.ended_at.is_(None),
            Assignment.staff_id == staff_id,
        )
        .order_by(Conversation.id)
        .with_for_update(of=Conversation)
    )
    for c in db.scalars(query):
        assignment = current(db, c)
        if assignment and assignment.staff_id == staff_id:
            assignment.ended_at = c.queued_at = datetime.now(UTC)
            assignment.end_reason = reason
            c.version += 1
            c.status = "WAITING"
    db.flush()


def close(db: Session, c: Conversation, actor: Actor, version: int) -> s.Conversation:
    if c.status == "CLOSED" or c.version != version:
        raise HTTPException(409, "Cuộc tư vấn đã thay đổi.")
    c.status = "CLOSED"
    c.version += 1
    c.closed_at = datetime.now(UTC)
    old = current(db, c)
    if old:
        old.ended_at = c.closed_at
        old.end_reason = "CLOSED"
    return finish(db, c, actor)


def messages(db: Session, c: Conversation, actor: Actor, after: int) -> list[s.Message]:
    rows = db.scalars(
        select(Message)
        .where(Message.conversation_id == c.id, Message.id > after)
        .order_by(Message.id)
        .limit(50)
    )
    result = [s.Message.model_validate(m) for m in rows]
    if actor.role == "ADMIN" and (not after or result):
        audit(db, actor, c, "SUPPORT_VIEW")
        db.commit()
    return result


def send(db: Session, c: Conversation, actor: Actor, body: s.Send) -> s.Message:
    assignment = current(db, c) if actor.role == "STAFF" else None
    previous = db.scalar(
        select(Message).where(
            Message.conversation_id == c.id,
            Message.idempotency_key == body.idempotency_key,
        )
    )
    assignment_id = assignment.id if assignment else None
    if previous:
        if (
            previous.content != body.content
            or previous.sender_type != actor.role
            or previous.assignment_id != assignment_id
        ):
            raise HTTPException(409, "Trùng mã tin nhắn.")
        return s.Message.model_validate(previous)
    if c.status == "CLOSED":
        raise HTTPException(409, "Đã kết thúc tư vấn.")
    message = Message(
        conversation_id=c.id,
        assignment_id=assignment_id,
        sender_type=actor.role,
        **body.model_dump(),
    )
    db.add(message)
    c.last_message_at = datetime.now(UTC)
    db.flush()
    result = s.Message.model_validate(message)
    db.commit()
    return result


def read(db: Session, c: Conversation, actor: Actor, through: int) -> None:
    last = db.get(Message, through)
    if not last or last.conversation_id != c.id:
        raise HTTPException(404, "Không tìm thấy tin nhắn.")
    db.execute(
        update(Message)
        .where(
            Message.conversation_id == c.id,
            Message.id <= through,
            Message.read_at.is_(None),
            Message.sender_type != actor.role,
        )
        .values(read_at=datetime.now(UTC))
    )
    db.commit()
