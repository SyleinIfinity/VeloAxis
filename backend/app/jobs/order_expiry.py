"""Periodic job: expire overdue PENDING_PAYMENT orders and release inventory/vouchers."""

from __future__ import annotations

from datetime import UTC, datetime

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.modules.inventory import reservations
from app.modules.orders.models import Order, OrderStatusHistory
from app.modules.orders.state_machine import is_safe_to_cancel
from app.modules.payments.models import Payment
from app.modules.vouchers import service as voucher_service


def expire_overdue_orders(db: Session, *, limit: int = 50) -> int:
    now = datetime.now(UTC)
    candidates = list(
        db.scalars(
            select(Order)
            .where(
                Order.status == "PENDING_PAYMENT",
                Order.payment_method == "STRIPE",
                Order.payment_deadline <= now,
                ~select(Payment.id)
                .where(
                    Payment.order_id == Order.id,
                    (
                        Payment.status.in_(
                            [
                                "CREATING",
                                "PENDING",
                                "PROCESSING",
                                "REVIEW_REQUIRED",
                                "SUCCEEDED",
                            ]
                        )
                    )
                    | (Payment.paid_at.is_not(None))
                    | ((Payment.status == "FAILED") & Payment.session_id.is_not(None)),
                )
                .exists(),
            )
            .order_by(Order.payment_deadline.asc())
            .limit(limit)
            .with_for_update(skip_locked=True)
        )
    )
    expired_count = 0
    for order in candidates:
        payments = list(
            db.scalars(
                select(Payment).where(Payment.order_id == order.id).with_for_update()
            )
        )
        if not is_safe_to_cancel(payments):
            continue
        order.status = "EXPIRED"
        order.version += 1
        order.updated_at = now
        reservations.finish(db, order, now, consume=False)
        voucher_service.release_voucher_for_order(db, order_id=order.id)
        db.add(
            OrderStatusHistory(
                order_id=order.id,
                actor_type="SYSTEM",
                internal_account_id=None,
                customer_id=None,
                from_status="PENDING_PAYMENT",
                to_status="EXPIRED",
                reason="Quá hạn thanh toán tự động hết hạn",
                created_at=now,
            )
        )
        expired_count += 1
    if expired_count:
        db.commit()
    else:
        db.rollback()
    return expired_count
