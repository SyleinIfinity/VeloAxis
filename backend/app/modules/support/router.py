from collections.abc import Callable
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response
from sqlalchemy.orm import Session

from app.core.customer_mutation import customer_mutation
from app.core.security import generate_token, hash_token
from app.db.session import get_db
from app.modules.auth.dependencies import (
    get_current_customer,
    require_admin,
    require_staff_or_admin,
)
from app.modules.chatbot import service as chat
from app.modules.support import schemas as s
from app.modules.support import service as svc
from app.modules.users.models import Customer, InternalAccount

router = APIRouter(prefix="/api/v1", tags=["support"])
guard = [Depends(customer_mutation)]
cookie = "veloaxis_support"


def optional_customer(
    request: Request, db: Session = Depends(get_db)
) -> Customer | None:
    return (
        get_current_customer(request, db)
        if request.cookies.get(request.app.state.settings.session_cookie_name)
        else None
    )


def shopper(
    request: Request, customer: Customer | None = Depends(optional_customer)
) -> svc.Actor:
    token = request.cookies.get(cookie)
    return svc.Actor(
        "CUSTOMER",
        customer.id if customer else None,
        hash_token(token) if token and not customer else None,
    )


def staff(
    account: InternalAccount = Depends(require_staff_or_admin),
    db: Session = Depends(get_db),
) -> svc.Actor:
    if account.role_code != "STAFF":
        raise HTTPException(403, "Chỉ nhân viên được tư vấn.")
    svc.active_staff(db, account.id)
    return svc.Actor("STAFF", account.id)


def admin(account: InternalAccount = Depends(require_admin)) -> svc.Actor:
    return svc.Actor("ADMIN", account.id)


@router.post("/support/conversations", dependencies=guard)
def start(
    body: s.Start,
    request: Request,
    response: Response,
    actor: svc.Actor = Depends(shopper),
    customer: Customer | None = Depends(optional_customer),
    db: Session = Depends(get_db),
) -> s.Conversation:
    settings = request.app.state.settings
    if body.chat_session_id:
        raw = request.cookies.get(settings.guest_chat_cookie_name)
        chat.owned(
            db,
            body.chat_session_id,
            customer,
            hash_token(raw) if raw else None,
            lock=True,
        )
    if not actor.id and not actor.guest:
        token = generate_token(24)
        response.set_cookie(
            cookie,
            token,
            httponly=True,
            samesite="lax",
            secure=settings.cookie_secure
            if settings.cookie_secure is not None
            else request.url.scheme == "https",
            max_age=7 * 86400,
        )
        actor = svc.Actor("CUSTOMER", None, hash_token(token))
    return svc.start(db, actor, body)


@router.post("/staff/support/conversations/{key}/accept", dependencies=guard)
def accept(
    key: UUID,
    body: s.Version,
    actor: svc.Actor = Depends(staff),
    db: Session = Depends(get_db),
) -> s.Conversation:
    assert actor.id
    return svc.assign(db, actor, key, actor.id, body.version, "STAFF_ACCEPT")


@router.patch("/admin/support/conversations/{key}/assignment", dependencies=guard)
def assign(
    key: UUID,
    body: s.Assignment,
    actor: svc.Actor = Depends(admin),
    db: Session = Depends(get_db),
) -> s.Conversation:
    return svc.assign(db, actor, key, body.staff_id, body.version, body.reason)


def register(prefix: str, identity: Callable[..., svc.Actor]) -> None:
    path = prefix + "/support/conversations"

    @router.get(path)
    def listing(
        status: s.ConversationStatus | None = None,
        page: int | None = Query(None, ge=1, le=2_147_483_647),
        page_size: int | None = Query(None, ge=1, le=100),
        actor: svc.Actor = Depends(identity),
        db: Session = Depends(get_db),
    ) -> s.ConversationPage | list[s.Conversation]:
        """Supply page or page_size for counts and paging. Omit both for legacy clients."""
        return svc.listing(db, actor, status, page=page, page_size=page_size)

    @router.get(path + "/{key}")
    def detail(
        key: UUID, actor: svc.Actor = Depends(identity), db: Session = Depends(get_db)
    ) -> s.Conversation:
        return svc.view(db, svc.accessible(db, actor, key), actor)

    @router.get(path + "/{key}/messages")
    def messages(
        key: UUID,
        after: int = Query(0, ge=0),
        actor: svc.Actor = Depends(identity),
        db: Session = Depends(get_db),
    ) -> list[s.Message]:
        return svc.messages(db, svc.accessible(db, actor, key), actor, after)

    if identity is admin:
        return

    @router.post(path + "/{key}/messages", dependencies=guard)
    def send(
        key: UUID,
        body: s.Send,
        actor: svc.Actor = Depends(identity),
        db: Session = Depends(get_db),
    ) -> s.Message:
        return svc.send(db, svc.accessible(db, actor, key), actor, body)

    @router.patch(path + "/{key}/read", status_code=204, dependencies=guard)
    def read(
        key: UUID,
        body: s.Read,
        actor: svc.Actor = Depends(identity),
        db: Session = Depends(get_db),
    ) -> None:
        svc.read(db, svc.accessible(db, actor, key), actor, body.through)

    @router.post(path + "/{key}/close", dependencies=guard)
    def close(
        key: UUID,
        body: s.Version,
        actor: svc.Actor = Depends(identity),
        db: Session = Depends(get_db),
    ) -> s.Conversation:
        return svc.close(db, svc.accessible(db, actor, key), actor, body.version)


register("", shopper)
register("/staff", staff)
register("/admin", admin)
