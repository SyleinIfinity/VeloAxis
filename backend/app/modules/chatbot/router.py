"""Domain F (F02, F03) Customer/Guest & Admin Chatbot HTTP router."""

from __future__ import annotations

from uuid import UUID

from fastapi import APIRouter, Depends, Request, Response
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.core.security import generate_token, hash_token
from app.db.session import get_db
from app.modules.auth.dependencies import get_optional_customer, require_admin
from app.modules.chatbot import service
from app.modules.chatbot.schemas import (
    ChatHistoryMessage,
    ChatProductCard,
    ChatRequest,
    ChatResponse,
)
from app.modules.users.models import Customer, InternalAccount

__all__ = [
    "ChatHistoryMessage",
    "ChatProductCard",
    "ChatRequest",
    "ChatResponse",
    "router",
]

router = APIRouter(prefix="/api/v1", tags=["chatbot"])


def _settings(request: Request) -> Settings:
    s = getattr(request.app.state, "settings", None)
    return s if isinstance(s, Settings) else Settings()


@router.post("/chat", response_model=ChatResponse)
def user_chat(
    payload: ChatRequest,
    request: Request,
    response: Response,
    customer: Customer | None = Depends(get_optional_customer),
    db: Session = Depends(get_db),
) -> ChatResponse:
    settings = _settings(request)
    guest_hash: str | None = None
    if customer is None:
        raw_guest = request.cookies.get(settings.guest_chat_cookie_name)
        if not raw_guest:
            raw_guest = generate_token(24)
            response.set_cookie(
                key=settings.guest_chat_cookie_name,
                value=raw_guest,
                httponly=True,
                samesite="lax",
                max_age=7 * 86400,
                path="/",
            )
        guest_hash = hash_token(raw_guest)

    return service.handle_user_chat(
        db,
        payload=payload,
        customer=customer,
        guest_hash=guest_hash,
    )


@router.get("/chat/sessions/{session_id}", response_model=list[ChatHistoryMessage])
def get_user_chat_history(
    session_id: UUID,
    request: Request,
    customer: Customer | None = Depends(get_optional_customer),
    db: Session = Depends(get_db),
) -> list[ChatHistoryMessage]:
    settings = _settings(request)
    raw_guest = request.cookies.get(settings.guest_chat_cookie_name)
    return service.get_user_chat_history(
        db,
        session_id=session_id,
        customer=customer,
        raw_guest_token=raw_guest,
    )


@router.post("/admin/chat", response_model=ChatResponse)
def admin_chat(
    payload: ChatRequest,
    admin: InternalAccount = Depends(require_admin),
    db: Session = Depends(get_db),
) -> ChatResponse:
    return service.handle_admin_chat(db, payload=payload, admin=admin)
