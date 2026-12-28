from datetime import datetime
from uuid import UUID

from sqlalchemy import func, or_, select, text
from sqlalchemy.orm import Session

from app.modules.notifications.models import (
    CustomerNotification,
    EmailAttempt,
    EmailOutbox,
)


def deliveries(
    db: Session,
    *,
    event_type: str | None = None,
    status: str | None = None,
    source_id: UUID | None = None,
    related_code: str | None = None,
    since: datetime | None = None,
    until: datetime | None = None,
    page: int = 1,
    page_size: int = 20,
) -> tuple[list[EmailOutbox], int]:
    query = select(EmailOutbox)
    if event_type:
        query = query.where(EmailOutbox.event_type == event_type)
    if status:
        query = query.where(EmailOutbox.status == status)
    if source_id:
        query = query.where(
            or_(
                *[
                    getattr(EmailOutbox, key) == source_id
                    for key in (
                        "order_id",
                        "voucher_id",
                        "customer_challenge_id",
                        "invitation_id",
                        "internal_challenge_id",
                    )
                ]
            )
        )
    if related_code:
        query = query.where(
            text("""(email_outbox.order_id IN (SELECT id FROM orders WHERE 'DH-' || order_number::text = :code)
            OR email_outbox.voucher_id IN (SELECT cv.id FROM customer_vouchers cv JOIN voucher_releases r ON r.id=cv.release_id WHERE cv.voucher_code=:code OR r.code=:code))""")
        ).params(code=related_code)
    if since:
        query = query.where(EmailOutbox.created_at >= since)
    if until:
        query = query.where(EmailOutbox.created_at < until)
    total = db.scalar(select(func.count()).select_from(query.subquery())) or 0
    rows = list(
        db.scalars(
            query.order_by(EmailOutbox.created_at.desc(), EmailOutbox.id.desc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        )
    )
    return rows, total


def attempts(
    db: Session, delivery_id: UUID, page: int, page_size: int
) -> tuple[list[EmailAttempt], int]:
    query = select(EmailAttempt).where(EmailAttempt.outbox_id == delivery_id)
    total = db.scalar(select(func.count()).select_from(query.subquery())) or 0
    return list(
        db.scalars(
            query.order_by(EmailAttempt.attempt_no.desc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        )
    ), total


def inbox(
    db: Session, customer_id: UUID, unread: bool | None, page: int, page_size: int
) -> tuple[list[CustomerNotification], int]:
    query = select(CustomerNotification).where(
        CustomerNotification.customer_id == customer_id
    )
    if unread is not None:
        query = query.where(
            CustomerNotification.read_at.is_(None)
            if unread
            else CustomerNotification.read_at.is_not(None)
        )
    total = db.scalar(select(func.count()).select_from(query.subquery())) or 0
    return list(
        db.scalars(
            query.order_by(
                CustomerNotification.created_at.desc(), CustomerNotification.id.desc()
            )
            .offset((page - 1) * page_size)
            .limit(page_size)
        )
    ), total
