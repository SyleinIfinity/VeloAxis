"""Guards shared by checkout, settlement and order fulfillment."""

from collections.abc import Iterable
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.modules.payments.models import Payment

OPEN = ("CREATING", "PENDING", "PROCESSING", "REVIEW_REQUIRED")


def lock_attempts(db: Session, order_id: UUID) -> list[Payment]:
    """The caller already holds the order lock, including after provider I/O."""
    return list(
        db.scalars(
            select(Payment)
            .where(Payment.order_id == order_id)
            .order_by(Payment.id)
            .with_for_update()
            .execution_options(populate_existing=True)
        )
    )


def needs_review(payment: Payment) -> bool:
    return (
        payment.status == "REVIEW_REQUIRED"
        or payment.review_required
        or payment.unresolved_failure
        or (payment.status == "PENDING" and not payment.session_id)
    )


def blocks_another_attempt(attempts: Iterable[Payment], current: UUID | None) -> bool:
    """A definitively closed, unpaid sibling is safe to retry."""
    return any(
        p.id != current
        and (
            needs_review(p)
            or p.status in OPEN
            or p.status in ("SUCCEEDED", "REFUNDED")
            or p.paid_at is not None
            or bool(p.paid_amount)
        )
        for p in attempts
    )
