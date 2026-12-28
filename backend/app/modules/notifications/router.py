"""Sanitized administrative email tracking and customer website notifications."""

from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response
from pydantic import AwareDatetime
from sqlalchemy.orm import Session

from app.core.customer_mutation import customer_mutation
from app.db.session import get_db
from app.modules.auth.dependencies import require_admin, require_customer
from app.modules.notifications import repository, service
from app.modules.notifications.models import EmailOutbox
from app.modules.notifications.schemas import (
    AttemptDTO,
    DeliveryDTO,
    DeliveryStatus,
    MarkReadInput,
    NotificationDTO,
    Page,
    RetryInput,
)
from app.modules.users.models import Customer, InternalAccount

router = APIRouter(prefix="/api/v1", tags=["notifications"])


def required_delivery(db: Session, delivery_id: UUID) -> EmailOutbox:
    entry = db.get(EmailOutbox, delivery_id)
    if entry is None:
        raise HTTPException(404, "Không tìm thấy lần gửi.")
    return entry


@router.get(
    "/admin/email-outbox",
    response_model=Page[DeliveryDTO],
    dependencies=[Depends(require_admin)],
)
def deliveries(
    response: Response,
    event_type: str | None = Query(default=None, max_length=40),
    related_code: str | None = Query(default=None, max_length=160),
    source_id: UUID | None = None,
    status: DeliveryStatus | None = None,
    since: AwareDatetime | None = None,
    until: AwareDatetime | None = None,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    db: Session = Depends(get_db),
) -> dict:
    if since and until and since >= until:
        raise HTTPException(422, "Khoảng thời gian không hợp lệ.")
    response.headers["Cache-Control"] = "no-store"
    rows, total = repository.deliveries(
        db,
        event_type=event_type,
        related_code=related_code,
        source_id=source_id,
        status=status,
        since=since,
        until=until,
        page=page,
        page_size=page_size,
    )
    return {
        "items": [service.delivery_dto(r) for r in rows],
        "total": total,
        "page": page,
        "page_size": page_size,
    }


@router.get(
    "/admin/email-outbox/{delivery_id}",
    response_model=DeliveryDTO,
    dependencies=[Depends(require_admin)],
)
def delivery(
    delivery_id: UUID, response: Response, db: Session = Depends(get_db)
) -> DeliveryDTO:
    response.headers["Cache-Control"] = "no-store"
    return service.delivery_dto(required_delivery(db, delivery_id))


@router.get(
    "/admin/email-outbox/{delivery_id}/attempts",
    response_model=Page[AttemptDTO],
    dependencies=[Depends(require_admin)],
)
def attempts(
    delivery_id: UUID,
    response: Response,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    db: Session = Depends(get_db),
) -> dict:
    required_delivery(db, delivery_id)
    response.headers["Cache-Control"] = "no-store"
    rows, total = repository.attempts(db, delivery_id, page, page_size)
    return {"items": rows, "total": total, "page": page, "page_size": page_size}


@router.post(
    "/admin/email-outbox/{delivery_id}/retry",
    response_model=DeliveryDTO,
    dependencies=[Depends(customer_mutation)],
)
def retry(
    delivery_id: UUID,
    data: RetryInput,
    request: Request,
    response: Response,
    actor: InternalAccount = Depends(require_admin),
    db: Session = Depends(get_db),
) -> DeliveryDTO:
    response.headers["Cache-Control"] = "no-store"
    return service.retry_delivery(
        db, request.app.state.settings, delivery_id, actor, data.reason
    )


@router.get("/me/notifications", response_model=Page[NotificationDTO])
def inbox(
    response: Response,
    unread: bool | None = None,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    customer: Customer = Depends(require_customer),
    db: Session = Depends(get_db),
) -> dict:
    response.headers["Cache-Control"] = "no-store"
    rows, total = repository.inbox(db, customer.id, unread, page, page_size)
    return {"items": rows, "total": total, "page": page, "page_size": page_size}


@router.patch(
    "/me/notifications/{notification_id}",
    response_model=NotificationDTO,
    dependencies=[Depends(customer_mutation)],
)
def mark_read(
    notification_id: UUID,
    data: MarkReadInput,
    response: Response,
    customer: Customer = Depends(require_customer),
    db: Session = Depends(get_db),
) -> NotificationDTO:
    response.headers["Cache-Control"] = "no-store"
    return service.mark_notification_read(db, customer.id, notification_id)
