from uuid import UUID

from fastapi import APIRouter, Depends, Request, Response
from sqlalchemy.orm import Session

from app.core.security import generate_token, hash_token
from app.db.session import get_db
from app.integrations.ollama.client import classify
from app.modules.auth.dependencies import get_current_customer, require_admin
from app.modules.chatbot import service
from app.modules.chatbot.advice import prohibited
from app.modules.chatbot.schemas import (
    AdminChatRequest,
    ChatHistoryMessage,
    ChatRequest,
    ChatResponse,
)
from app.modules.users.models import Customer, InternalAccount

router = APIRouter(prefix="/api/v1", tags=["chatbot"])


def customer_or_guest(
    request: Request, db: Session = Depends(get_db)
) -> Customer | None:
    if request.cookies.get(request.app.state.settings.session_cookie_name):
        return get_current_customer(request, db)
    return None


def guest_hash(request: Request, response: Response | None = None) -> str | None:
    settings = request.app.state.settings
    name = settings.guest_chat_cookie_name
    token = request.cookies.get(name)
    if not token and response is not None:
        token = generate_token(24)
        response.set_cookie(
            name,
            token,
            httponly=True,
            samesite="lax",
            secure=settings.cookie_secure
            if settings.cookie_secure is not None
            else request.url.scheme == "https",
            max_age=30 * 86400,
        )
    return hash_token(token) if token else None


@router.post("/chat/guest", status_code=204)
def prepare_guest(
    request: Request,
    response: Response,
    customer: Customer | None = Depends(customer_or_guest),
) -> None:
    if not customer:
        guest_hash(request, response)


def intent(payload: ChatRequest, request: Request) -> str:
    if prohibited(payload.message):
        return ""
    activity = next(
        (
            word
            for word in (
                "đi làm",
                "địa hình",
                "đạp xe",
                "đi học",
                "bảo vệ đầu",
                "chở đồ",
                "đường trường",
            )
            if word in payload.message.lower()
        ),
        "",
    )
    return classify(request.app.state.settings, activity)


@router.post("/chat")
def user_chat(
    payload: ChatRequest,
    request: Request,
    response: Response,
    hint: str = Depends(intent),
    customer: Customer | None = Depends(customer_or_guest),
    db: Session = Depends(get_db),
) -> ChatResponse:
    return service.chat(
        db, payload, customer, None if customer else guest_hash(request, response), hint
    )


@router.get("/chat/sessions/{session_id}")
def user_history(
    session_id: UUID,
    request: Request,
    customer: Customer | None = Depends(customer_or_guest),
    db: Session = Depends(get_db),
) -> list[ChatHistoryMessage]:
    return service.history(
        db, service.owned(db, session_id, customer, guest_hash(request))
    )


@router.delete("/chat/sessions/{session_id}", status_code=204)
def archive_user(
    session_id: UUID,
    request: Request,
    customer: Customer | None = Depends(customer_or_guest),
    db: Session = Depends(get_db),
) -> None:
    service.archive(
        db, service.owned(db, session_id, customer, guest_hash(request), lock=True)
    )


@router.post("/admin/chat")
def admin_chat(
    payload: AdminChatRequest,
    admin: InternalAccount = Depends(require_admin),
    db: Session = Depends(get_db),
) -> ChatResponse:
    return service.chat(db, payload, admin)


@router.get("/admin/chat/sessions/{session_id}")
def admin_history(
    session_id: UUID,
    admin: InternalAccount = Depends(require_admin),
    db: Session = Depends(get_db),
) -> list[ChatHistoryMessage]:
    return service.history(db, service.owned(db, session_id, admin))


@router.delete("/admin/chat/sessions/{session_id}", status_code=204)
def archive_admin(
    session_id: UUID,
    admin: InternalAccount = Depends(require_admin),
    db: Session = Depends(get_db),
) -> None:
    service.archive(db, service.owned(db, session_id, admin, lock=True))
