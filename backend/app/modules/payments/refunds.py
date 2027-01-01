"""One full, admin-requested refund per payment. An uncertain result is read back first."""

from datetime import UTC, datetime
from uuid import UUID

from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.integrations.stripe import client
from app.modules.audit.models import record_audit
from app.modules.orders.models import Order
from app.modules.orders.schemas import RefundDTO
from app.modules.payments.attempts import (
    blocks_another_attempt,
    lock_attempts,
    needs_review,
)
from app.modules.payments.models import Payment, PaymentRefund
from app.modules.users.models import InternalAccount


def refund(
    db: Session,
    settings: Settings,
    payment_id: UUID,
    admin: InternalAccount,
    reason: str,
) -> RefundDTO:
    if admin.role_code != "ADMIN":
        raise HTTPException(403, "ADMIN_REQUIRED")
    actor = admin.id
    oid = db.scalar(select(Payment.order_id).where(Payment.id == payment_id))
    if not oid:
        raise HTTPException(404, "PAYMENT_NOT_FOUND")
    order = db.get(Order, oid, with_for_update=True, populate_existing=True)
    attempts = lock_attempts(db, oid)
    payment = next((p for p in attempts if p.id == payment_id), None)
    if (
        not order
        or not payment
        or payment.provider != "STRIPE"
        or payment.environment != settings.app_env
        or payment.payment_mode != "TEST"
        or not payment.intent_id
        or not payment.paid_at
        or payment.paid_amount != order.total_amount
        or order.settled_payment_id != payment_id
        or order.status not in ("RETURNED", "COMPLETED")
        or payment.status not in ("SUCCEEDED", "REFUNDED")
    ):
        raise HTTPException(409, "REFUND_NOT_ELIGIBLE")
    row = db.get(
        PaymentRefund, payment_id, with_for_update=True, populate_existing=True
    )
    if row and row.status == "REFUNDED":
        return RefundDTO.model_validate(row)
    operation = "inspect" if row else "create"
    if not row:
        if (
            payment.status != "SUCCEEDED"
            or needs_review(payment)
            or blocks_another_attempt(attempts, payment_id)
        ):
            raise HTTPException(409, "PAYMENT_REVIEW_REQUIRED")
        row = PaymentRefund(
            payment_id=payment_id,
            requested_by=actor,
            amount=payment.paid_amount,
            idempotency_key=f"refund:{payment_id}",
            reason=reason,
            status="REQUESTED",
            history=[],
        )
        db.add(row)
        record_audit(
            db,
            actor_type="INTERNAL",
            internal_account_id=actor,
            actor_role="ADMIN",
            action="REFUND_REQUESTED",
            entity_type="PAYMENT",
            entity_id=str(payment_id),
            reason=reason,
        )
    expected = {
        "order_id": str(oid),
        "payment_id": str(payment_id),
        "intent_id": payment.intent_id,
        "idempotency_key": row.idempotency_key,
        "amount": row.amount,
        "currency": "VND",
        "environment": settings.app_env,
    }
    known_id = row.refund_id
    db.commit()
    state = "REVIEW_REQUIRED"
    reference = None
    try:
        info = client.refund_command(
            settings,
            operation=operation,
            order_id=str(oid),
            payment_id=str(payment_id),
            intent_id=expected["intent_id"],
            idempotency_key=expected["idempotency_key"],
            amount=expected["amount"],
            refund_id=known_id,
        )
        if (
            all(info.get(key) == value for key, value in expected.items())
            and type(info.get("amount")) is int
            and isinstance(info.get("refund_id"), str)
            and info["refund_id"].startswith("re_")
            and (not known_id or info["refund_id"] == known_id)
        ):
            reference = info["refund_id"]
            state = {"succeeded": "REFUNDED", "failed": "FAILED"}.get(
                info.get("status"), "REVIEW_REQUIRED"
            )
    except client.StripeClientError:
        # The request may already have reached Stripe. No new key and no blind retry.
        pass
    db.get(Order, oid, with_for_update=True, populate_existing=True)
    payment = db.get(Payment, payment_id, with_for_update=True, populate_existing=True)
    row = db.get(
        PaymentRefund, payment_id, with_for_update=True, populate_existing=True
    )
    assert payment and row
    if row.refund_id and reference != row.refund_id:
        state = "REVIEW_REQUIRED"
        reference = None
    now = datetime.now(UTC)
    row.history = [
        *row.history,
        {
            "operation": operation,
            "status": state,
            "actor": str(actor),
            "at": now.isoformat(),
            "refund_id": reference,
        },
    ]
    if row.status != "REFUNDED":
        row.refund_id = reference or row.refund_id
        row.status = state
        row.updated_at = now
        if state == "REFUNDED":
            payment.status = state
            payment.updated_at = now
    record_audit(
        db,
        actor_type="INTERNAL",
        internal_account_id=actor,
        actor_role="ADMIN",
        action="REFUND_RECONCILED",
        entity_type="PAYMENT",
        entity_id=str(payment_id),
        changes={"status": row.status},
    )
    db.commit()
    return RefundDTO.model_validate(row)
