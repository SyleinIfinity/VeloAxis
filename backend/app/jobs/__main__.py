"""Run the existing maintenance jobs with independent, short transactions."""

import logging
import time
from datetime import UTC, datetime, timedelta

from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.db.session import database_engine
from app.jobs.order_expiry import expire_overdue_orders
from app.jobs.outbox_dispatcher import dispatch_pending_batch
from app.modules.orders.models import Order
from app.modules.payments.models import Payment
from app.modules.payments.service import OPEN, reconcile_payment
from app.modules.vouchers.issuance import activate_due_releases

logger = logging.getLogger(__name__)


def reconcile_due(db: Session, settings: Settings, limit: int = 20) -> None:
    now = datetime.now(UTC)
    rows = db.execute(
        select(Payment.id, Order.payment_deadline)
        .join(Order, Order.id == Payment.order_id)
        .where(
            Payment.environment == settings.app_env,
            Payment.payment_mode == "TEST",
            Payment.status.in_(OPEN),
            Payment.provider == "STRIPE",
            Order.status == "PENDING_PAYMENT",
            Payment.updated_at < now - timedelta(minutes=1),
        )
        .order_by(Payment.updated_at, Payment.id)
        .limit(limit)
    ).all()
    db.commit()
    for pid, deadline in rows:
        try:
            reconcile_payment(
                db,
                settings=settings,
                admin=None,
                payment_id=pid,
                expire=deadline is not None and deadline <= now,
            )
        except HTTPException as exc:
            db.rollback()
            logger.warning("Stripe reconciliation deferred (%s)", exc.status_code)


def main() -> None:
    settings = Settings()
    settings.check_runtime()
    if settings.app_env == "test" or not settings.database_url:
        raise RuntimeError("Worker requires a configured non-test database")
    engine = database_engine(settings.database_url.get_secret_value())
    try:
        while True:
            with Session(engine, expire_on_commit=False) as db:
                if settings.checkout_function_url:
                    reconcile_due(db, settings)
                expire_overdue_orders(db, settings=settings)
                activate_due_releases(db, settings.app_env)
                db.commit()
                if settings.mail_function_url:
                    dispatch_pending_batch(db, settings)
            time.sleep(60)
    finally:
        engine.dispose()


if __name__ == "__main__":
    main()
