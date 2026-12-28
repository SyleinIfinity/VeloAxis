"""Periodic job: expire overdue PENDING_PAYMENT orders and release inventory/vouchers."""

from __future__ import annotations

from datetime import UTC, datetime

from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.modules.inventory import reservations
from app.modules.orders.models import Order, OrderStatusHistory
from app.modules.orders.state_machine import is_safe_to_cancel
from app.modules.payments.models import Payment
from app.modules.payments.service import close_for_release
from app.modules.vouchers import service as voucher_service


def expire_overdue_orders(
    db: Session, *, limit: int = 50, settings: Settings | None = None
) -> int:
    now = datetime.now(UTC)
    due = (
        Order.status == "PENDING_PAYMENT",
        Order.payment_method == "STRIPE",
        Order.payment_deadline <= now,
        Order.settled_payment_id.is_(None),
        Order.paid_at.is_(None),
    )
    ids = list(
        db.scalars(
            select(Order.id).where(*due).order_by(Order.payment_deadline).limit(limit)
        )
    )
    db.commit()
    expired_count = 0
    for oid in ids:
        if settings:
            try:
                close_for_release(db, settings, oid)
            except HTTPException:
                db.rollback()
                continue
        order = db.scalar(
            select(Order)
            .where(Order.id == oid, *due)
            .with_for_update(skip_locked=True)
            .execution_options(populate_existing=True)
        )
        if not order:
            db.rollback()
            continue
        payments = list(
            db.scalars(
                select(Payment)
                .where(Payment.order_id == order.id)
                .with_for_update()
                .execution_options(populate_existing=True)
            )
        )
        if not is_safe_to_cancel(payments):
            db.rollback()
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
        db.commit()
        expired_count += 1
    return expired_count
