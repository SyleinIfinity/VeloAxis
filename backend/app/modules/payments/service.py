"""Payments module owns payment attempts (D01), verified webhook events (D02), and reconciliation."""

from __future__ import annotations

from datetime import UTC, datetime, timedelta
from typing import Any
from uuid import UUID

from fastapi import HTTPException
from sqlalchemy import select, text
from sqlalchemy.orm import Session

from app.core.codes import format_order_code, next_transaction_code
from app.core.config import Settings
from app.integrations.stripe import client as stripe_client
from app.integrations.stripe.client import StripeClientError, StripeUncertainError
from app.modules.audit.models import record_audit
from app.modules.inventory import reservations
from app.modules.notifications import service as notif_service
from app.modules.orders.models import (
    Order,
    OrderItem,
    OrderStatusHistory,
)
from app.modules.orders.schemas import CheckoutSessionResponse
from app.modules.payments.attempts import (
    OPEN,
    blocks_another_attempt,
    lock_attempts,
    needs_review,
)
from app.modules.payments.models import ASYNC_PAYMENT_FAILED, Payment, PaymentEvent
from app.modules.payments.schemas import PaymentWebhookEventRequest
from app.modules.users.models import Customer, InternalAccount
from app.modules.vouchers import service as voucher_service

OTHER_PAYMENT_UNRESOLVED = "OTHER_PAYMENT_UNRESOLVED"
UNVERIFIED_ASYNC_FAILURE = "ASYNC_FAILURE_UNVERIFIED"
PAID_AFTER_ASYNC_FAILURE = "PAID_AFTER_ASYNC_FAILURE"


def _check_session(
    info: dict[str, Any],
    settings: Settings,
    order_id: UUID,
    payment_id: UUID,
    expected: int,
    sid: str | None = None,
) -> None:
    metadata = info.get("metadata")
    required = {
        "environment": settings.app_env,
        "order_id": str(order_id),
        "payment_id": str(payment_id),
    }
    if (
        not isinstance(metadata, dict)
        or any(metadata.get(k) != v for k, v in required.items())
        or not isinstance(info.get("session_id"), str)
        or not info["session_id"]
        or (sid is not None and info["session_id"] != sid)
        or (
            info.get("intent_id") is not None
            and (not isinstance(info["intent_id"], str) or not info["intent_id"])
        )
        or type(info.get("amount_total")) is not int
        or info["amount_total"] != expected
        or str(info.get("currency")).upper() != "VND"
    ):
        raise StripeUncertainError("Stripe response does not match payment")
    if info.get("status") == "open" and not str(info.get("checkout_url")).startswith(
        "https://checkout.stripe.com/"
    ):
        raise StripeUncertainError("Invalid Stripe redirect")


def _resume(
    db: Session, settings: Settings, payment: Payment
) -> CheckoutSessionResponse:
    pid, oid, sid, expected = (
        payment.id,
        payment.order_id,
        payment.session_id,
        payment.expected_amount,
    )
    if payment.environment != settings.app_env or payment.payment_mode != "TEST":
        raise HTTPException(409, "PAYMENT_SCOPE_MISMATCH")
    db.commit()
    try:
        info = stripe_client.inspect_checkout_session(
            settings, order_id=str(oid), payment_id=str(pid), session_id=sid
        )
        _check_session(info, settings, oid, pid, expected, sid)
    except RuntimeError as exc:
        raise HTTPException(503, "Chưa xác nhận được phiên Stripe.") from exc
    return _finish_checkout(db, settings, oid, pid, info)


def _finish_checkout(
    db: Session, settings: Settings, oid: UUID, pid: UUID, info: dict[str, Any]
) -> CheckoutSessionResponse:
    # Another attempt may have settled or entered review during creation or resume.
    order = db.get(Order, oid, with_for_update=True, populate_existing=True)
    attempts = lock_attempts(db, oid)
    current = next((p for p in attempts if p.id == pid), None)
    if not order or not current:
        raise HTTPException(409, "PAYMENT_REFERENCE_MISMATCH")
    if (current.session_id and current.session_id != info["session_id"]) or (
        current.intent_id
        and info.get("intent_id")
        and current.intent_id != info["intent_id"]
    ):
        raise HTTPException(409, "PAYMENT_REFERENCE_MISMATCH")
    if info.get("status") != "open" or info.get("payment_status") != "unpaid":
        raise HTTPException(409, "Phiên đã đóng hoặc đang chờ đối soát.")

    # Keep the provider reference even when the link must be withheld. A webhook
    # can beat the create response, so never regress an already advanced attempt.
    current.session_id = info["session_id"]
    current.intent_id = current.intent_id or info.get("intent_id")
    if info.get("expires_at"):
        try:
            expiry = datetime.fromisoformat(str(info["expires_at"]))
            if expiry.tzinfo is None:
                raise ValueError
        except ValueError as exc:
            raise HTTPException(409, "PAYMENT_REVIEW_REQUIRED") from exc
        current.provider_expires_at = expiry
    now = datetime.now(UTC)
    if current.status == "CREATING":
        current.status = "PENDING"
        current.updated_at = now
    expires = current.provider_expires_at or current.requested_expires_at
    allowed = (
        order.status == "PENDING_PAYMENT"
        and order.payment_method == "STRIPE"
        and not order.settled_payment_id
        and not order.paid_at
        and order.payment_deadline > now
        and expires > now
        and current.status == "PENDING"
        and not needs_review(current)
        and not current.paid_at
        and not current.paid_amount
        and not blocks_another_attempt(attempts, pid)
    )
    if not allowed:
        close_open = current.status == "PENDING" and not current.paid_at
        db.commit()
        if close_open:
            # Release all DB locks. A racing payment is handled by the same
            # evidence checks as a webhook. A timeout leaves the hold in place.
            try:
                reconcile_payment(
                    db, settings=settings, admin=None, payment_id=pid, expire=True
                )
            except HTTPException:
                db.rollback()
        raise HTTPException(409, "PAYMENT_REVIEW_REQUIRED")
    response = CheckoutSessionResponse(
        payment_id=pid,
        transaction_code=current.transaction_code,
        status="PENDING",
        checkout_url=info["checkout_url"],
        session_id=current.session_id,
        expires_at=expires,
    )
    db.commit()
    return response


def start_order_checkout(
    db: Session,
    *,
    settings: Settings,
    customer: Customer,
    order_id: UUID,
    idempotency_key: str,
) -> CheckoutSessionResponse:
    order = db.scalar(
        select(Order)
        .where(Order.id == order_id, Order.customer_id == customer.id)
        .with_for_update()
        .execution_options(populate_existing=True)
    )
    if order is None:
        raise HTTPException(404, "Không tìm thấy đơn hàng.")
    if order.status != "PENDING_PAYMENT" or order.payment_method != "STRIPE":
        raise HTTPException(
            409, "Đơn hàng không còn ở trạng thái chờ thanh toán Stripe."
        )
    now = datetime.now(UTC)
    if order.payment_deadline and order.payment_deadline <= now:
        raise HTTPException(409, "Đơn hàng đã quá hạn thanh toán.")

    # A lost redirect must not create a second Checkout session.
    attempts = lock_attempts(db, order_id)
    active = next((p for p in attempts if p.status in OPEN), None)
    if (
        order.settled_payment_id
        or order.paid_at
        or blocks_another_attempt(attempts, active.id if active else None)
        or (active and (needs_review(active) or active.paid_at or active.paid_amount))
    ):
        raise HTTPException(409, "PAYMENT_REVIEW_REQUIRED")
    if active and active.status == "PENDING" and active.session_id:
        return _resume(db, settings, active)
    if (
        active
        and active.status == "CREATING"
        and active.updated_at < now - timedelta(minutes=1)
    ):
        _flag_unknown(db, active.id)
    if active:
        raise HTTPException(409, "Đang chờ kết quả giao dịch trước.")
    db.execute(
        text("SELECT pg_advisory_xact_lock(hashtextextended(:key, 1))"),
        {"key": idempotency_key},
    )
    if db.scalar(
        select(Payment.id).where(
            Payment.idempotency_key == idempotency_key,
            Payment.environment == settings.app_env,
        )
    ):
        raise HTTPException(409, "Idempotency-Key đã được sử dụng.")

    requested_expires = max(
        now + timedelta(minutes=35),
        order.payment_deadline or (now + timedelta(minutes=35)),
    )
    payment = Payment(
        transaction_code=next_transaction_code(db),
        order_id=order.id,
        provider="STRIPE",
        environment=settings.app_env,
        payment_mode="TEST",
        idempotency_key=idempotency_key,
        expected_amount=order.total_amount,
        currency="VND",
        status="CREATING",
        requested_expires_at=requested_expires,
    )
    db.add(payment)
    db.flush()

    order_items = list(
        db.scalars(select(OrderItem).where(OrderItem.order_id == order.id))
    )
    if order.discount_amount > 0 or order.shipping_fee > 0:
        stripe_items = [
            {
                "name": f"Đơn hàng VeloAxis {format_order_code(order.order_number)}",
                "quantity": 1,
                "unit_amount": order.total_amount,
            }
        ]
    else:
        stripe_items = [
            {
                "name": f"{it.product_name} ({it.sku})",
                "quantity": it.quantity,
                "unit_amount": it.unit_price,
            }
            for it in order_items
        ]

    # Commit CREATING before external network call to avoid holding DB row locks over HTTP
    payment_id = payment.id
    total_amount = order.total_amount
    db.commit()

    try:
        res = stripe_client.create_checkout_session(
            settings,
            order_id=str(order_id),
            payment_id=str(payment_id),
            idempotency_key=idempotency_key,
            expected_amount=total_amount,
            items=stripe_items,
            expires_at=requested_expires,
        )
        _check_session(res, settings, order_id, payment_id, total_amount)
        if res.get("status") != "open" or res.get("payment_status") != "unpaid":
            raise StripeUncertainError("Session not open")
    except StripeUncertainError as exc:
        p_row = db.scalar(
            select(Payment)
            .where(Payment.id == payment_id)
            .with_for_update()
            .execution_options(populate_existing=True)
        )
        if p_row is not None and p_row.status == "CREATING":
            p_row.status = "REVIEW_REQUIRED"
            p_row.review_required = True
            p_row.review_reason = "PROVIDER_OUTCOME_UNCERTAIN"
            p_row.last_error_code = "PROVIDER_UNCERTAIN"
            p_row.updated_at = datetime.now(UTC)
            db.commit()
        raise HTTPException(
            503, "Chưa xác nhận được phiên Stripe, cần đối soát."
        ) from exc
    except StripeClientError as exc:
        p_row = db.scalar(
            select(Payment)
            .where(Payment.id == payment_id)
            .with_for_update()
            .execution_options(populate_existing=True)
        )
        if p_row is not None and p_row.status == "CREATING":
            p_row.status = "FAILED"
            p_row.last_error_code = "PROVIDER_ERROR"
            p_row.updated_at = datetime.now(UTC)
            db.commit()
        raise HTTPException(503, "Không thể khởi tạo phiên Stripe.") from exc

    except RuntimeError as exc:
        _flag_unknown(db, payment_id)
        raise HTTPException(503, "PAYMENT_REVIEW_REQUIRED") from exc

    return _finish_checkout(db, settings, order_id, payment_id, res)


def _reconciliation_id(payment_id: UUID, state: str, paid: str) -> str:
    return f"reconcile:{payment_id}:{state}:{paid}"


def _correct_reconciled_time(
    db: Session,
    order: Order,
    payment: Payment,
    payload: PaymentWebhookEventRequest,
    now: datetime,
) -> None:
    # Only replace a provisional inspection time, never an earlier webhook's evidence.
    inspection_id = _reconciliation_id(payment.id, "complete", "paid")
    if (
        payload.provider_event_id == inspection_id
        or payment.session_id != payload.session_id
    ):
        return
    provisional = db.scalar(
        select(PaymentEvent.id).where(
            PaymentEvent.provider == payment.provider,
            PaymentEvent.environment == payment.environment,
            PaymentEvent.payment_mode == payment.payment_mode,
            PaymentEvent.provider_event_id == inspection_id,
            PaymentEvent.payment_id == payment.id,
            PaymentEvent.status == "PROCESSED",
            PaymentEvent.event_created_at == payment.paid_at,
        )
    )
    if provisional is not None:
        payment.paid_at = order.paid_at = payload.event_created_at
        payment.updated_at = order.updated_at = now


def _lock_event(db: Session, event_id: str) -> None:
    # Always lock the event before Order -> Payment, including reconciliation.
    db.execute(
        text("SELECT pg_advisory_xact_lock(hashtextextended(:key, 2))"),
        {"key": event_id},
    )


def apply_verified_payment_event(
    db: Session,
    *,
    settings: Settings,
    payload: PaymentWebhookEventRequest,
) -> dict[str, Any]:
    if payload.environment is not None and payload.environment != settings.app_env:
        raise HTTPException(
            422, {"code": "ENVIRONMENT_MISMATCH", "message": "Môi trường không khớp."}
        )

    _lock_event(db, payload.provider_event_id)
    existing_ev = db.scalars(
        select(PaymentEvent).where(
            PaymentEvent.provider == "STRIPE",
            PaymentEvent.environment == settings.app_env,
            PaymentEvent.payment_mode == payload.payment_mode,
            PaymentEvent.provider_event_id == payload.provider_event_id,
        )
    ).first()
    if existing_ev is not None:
        return {"status": "DUPLICATE_IGNORED", "event_id": str(existing_ev.id)}

    payment_lookup: Payment | None = None
    if payload.payment_id is not None:
        payment_lookup = db.get(Payment, payload.payment_id)
    if payload.payment_id is None and payload.intent_id:
        payment_lookup = db.scalar(
            select(Payment).where(
                Payment.intent_id == payload.intent_id,
                Payment.provider == "STRIPE",
                Payment.environment == settings.app_env,
                Payment.payment_mode == payload.payment_mode,
            )
        )
    if not payment_lookup and payload.payment_id is None and payload.session_id:
        payment_lookup = db.scalars(
            select(Payment).where(
                Payment.session_id == payload.session_id,
                Payment.environment == settings.app_env,
                Payment.payment_mode == payload.payment_mode,
            )
        ).first()

    now = datetime.now(UTC)
    ev = PaymentEvent(
        payment_id=payment_lookup.id if payment_lookup else None,
        provider="STRIPE",
        environment=settings.app_env,
        payment_mode=payload.payment_mode,
        provider_event_id=payload.provider_event_id,
        event_type=payload.event_type,
        object_id=payload.object_id,
        payload=payload.model_dump(mode="json"),
        status="RECEIVED",
        event_created_at=payload.event_created_at or now,
        received_at=now,
    )
    if payment_lookup is None:
        db.add(ev)
        # Early webhook arrived before session_id persisted — store safely for reconciliation
        ev.status = "REVIEW_REQUIRED"
        ev.error_code = "PAYMENT_NOT_LINKED_YET"
        db.commit()
        return {"status": "STORED_UNLINKED", "event_id": str(ev.id)}

    # Strict lock order matching orders/service.py: Order FIRST, Payment SECOND (prevents AB-BA deadlock)
    order = db.scalar(
        select(Order)
        .where(Order.id == payment_lookup.order_id)
        .with_for_update()
        .execution_options(populate_existing=True)
    )
    assert order is not None
    attempts = lock_attempts(db, order.id)
    payment = next((p for p in attempts if p.id == payment_lookup.id), None)
    assert payment is not None

    db.add(ev)
    session_event = payload.event_type.startswith("checkout.session.")
    success = payload.event_type in (
        "checkout.session.completed",
        "checkout.session.async_payment_succeeded",
    )
    expired = payload.event_type == "checkout.session.expired"
    async_failed = payload.event_type == "checkout.session.async_payment_failed"
    closed_unpaid = expired or async_failed
    same_scope = (
        payment.environment == payload.environment
        and payment.payment_mode == payload.payment_mode
        and payment.provider == payload.provider
        and order.payment_method == "STRIPE"
    )
    mismatch = (
        not same_scope
        or payload.payment_id != payment.id
        or payload.order_id != order.id
        or (
            session_event
            and (
                not payload.session_id
                or payload.session_id != payload.object_id
                or (payment.session_id and payment.session_id != payload.session_id)
            )
        )
        or (
            payment.intent_id
            and (payload.intent_id or async_failed)
            and payment.intent_id != payload.intent_id
        )
    )
    ev.status = "PROCESSED"
    ev.processed_at = now
    if mismatch:
        ev.status = "REVIEW_REQUIRED"
        ev.error_code = "PAYMENT_REFERENCE_MISMATCH"
    elif (success or closed_unpaid) and (
        payload.amount_total != payment.expected_amount
        or payment.expected_amount != order.total_amount
        or (payload.currency or "").upper() != payment.currency
        or payment.currency != order.currency
        or payload.payment_status not in {"paid", "unpaid"}
        or (closed_unpaid and payload.payment_status != "unpaid")
    ):
        ev.status = "REVIEW_REQUIRED"
        ev.error_code = "PAYMENT_EVIDENCE_MISMATCH"
    # Neither a repeated success nor a stale failure resolves conflicting evidence.
    if payment.review_reason == PAID_AFTER_ASYNC_FAILURE:
        ev.status = "REVIEW_REQUIRED"
        ev.error_code = ev.error_code or PAID_AFTER_ASYNC_FAILURE
    elif payment.review_reason == OTHER_PAYMENT_UNRESOLVED and (
        ev.status == "REVIEW_REQUIRED"
        or not success
        or payload.payment_status != "paid"
    ):
        # A stale failure or expiry cannot erase the second receipt.
        ev.status = "REVIEW_REQUIRED"
        ev.error_code = ev.error_code or OTHER_PAYMENT_UNRESOLVED
    elif ev.status == "REVIEW_REQUIRED":
        if same_scope and payment.status in OPEN and (not mismatch or async_failed):
            payment.review_required = True
            if async_failed:
                payment.review_reason = UNVERIFIED_ASYNC_FAILURE
            elif payment.review_reason != UNVERIFIED_ASYNC_FAILURE:
                payment.review_reason = ev.error_code
            payment.status = "REVIEW_REQUIRED"
            payment.updated_at = now
    elif (
        payment.status in ("SUCCEEDED", "REFUNDED")
        and order.settled_payment_id == payment.id
    ):
        if success and payload.payment_status == "paid":
            _correct_reconciled_time(db, order, payment, payload, now)
    elif (success or closed_unpaid) and (
        order.status != "PENDING_PAYMENT"
        or order.settled_payment_id
        or payment.status not in OPEN
    ):
        ev.status = "REVIEW_REQUIRED"
        ev.error_code = "LATE_PAYMENT_EVENT"
        if success and payload.payment_status == "paid":
            payment.review_required = True
            payment.review_reason = ev.error_code
    elif (
        success
        and payload.payment_status == "paid"
        and blocks_another_attempt(attempts, payment.id)
    ):
        # Record the actual receipt, but leave the order, stock, voucher, mail
        # and recognized revenue untouched until the other evidence is resolved.
        ev.status = "REVIEW_REQUIRED"
        ev.error_code = OTHER_PAYMENT_UNRESOLVED
        payment.status = "REVIEW_REQUIRED"
        payment.review_required = True
        payment.review_reason = OTHER_PAYMENT_UNRESOLVED
        payment.session_id = payload.session_id
        payment.intent_id = payload.intent_id or payment.intent_id
        payment.paid_at = payment.paid_at or payload.event_created_at
        payment.paid_amount = payload.amount_total
        payment.updated_at = now
    elif closed_unpaid:
        payment.status = "FAILED" if async_failed else "EXPIRED"
        payment.session_id = payload.session_id
        if async_failed:
            payment.intent_id = payload.intent_id or payment.intent_id
            payment.last_error_code = ASYNC_PAYMENT_FAILED
        payment.review_required = False
        payment.review_reason = None
        payment.updated_at = now
    elif success and payload.payment_status == "unpaid":
        payment.session_id = payload.session_id
        payment.intent_id = payload.intent_id or payment.intent_id
        # A stale complete/unpaid snapshot cannot disprove a disputed failure.
        if payment.review_reason != UNVERIFIED_ASYNC_FAILURE:
            payment.review_required = False
            payment.review_reason = None
            payment.status = "PROCESSING"
        payment.updated_at = now
    elif success and payload.payment_status == "paid":
        paid_amt = payload.amount_total
        payment.session_id = payload.session_id
        payment.intent_id = payload.intent_id or payment.intent_id
        payment.paid_amount = paid_amt
        payment.paid_at = payment.paid_at or payload.event_created_at
        payment.status = "SUCCEEDED"
        payment.review_required = False
        payment.review_reason = None
        payment.last_error_code = None
        payment.updated_at = now
        order.settled_payment_id = payment.id
        order.paid_at = payment.paid_at
        order.status = "CONFIRMED"
        order.version += 1
        order.updated_at = now

        reservations.finish(db, order, now, consume=True)
        voucher_service.mark_voucher_used(db, order_id=order.id)
        db.add(
            OrderStatusHistory(
                order_id=order.id,
                actor_type="SYSTEM",
                internal_account_id=None,
                customer_id=None,
                from_status="PENDING_PAYMENT",
                to_status="CONFIRMED",
                reason="Stripe xác nhận thanh toán",
                created_at=now,
            )
        )
        order_items = list(
            db.scalars(select(OrderItem).where(OrderItem.order_id == order.id))
        )
        notif_service.enqueue_email(
            db,
            settings=settings,
            event_type="ORDER_PAYMENT_SUCCEEDED",
            dedup_key=f"order_paid:{order.id}",
            recipient=order.customer_email,
            payload={
                "order_number": format_order_code(order.order_number),
                "customer_name": order.customer_name,
                "total_amount": order.total_amount,
                "items": [
                    {
                        "name": it.product_name,
                        "quantity": it.quantity,
                        "unit_price": it.unit_price,
                    }
                    for it in order_items
                ],
            },
            order_id=order.id,
        )
        record_audit(
            db,
            actor_type="SYSTEM",
            action="ORDER_PAYMENT_SETTLED",
            entity_type="ORDER",
            entity_id=str(order.id),
            changes={
                "payment_id": str(payment.id),
                "transaction_code": payment.transaction_code,
                "paid_amount": paid_amt,
            },
        )
        ev.status = "PROCESSED"
        ev.processed_at = now
    elif (
        payload.event_type == "payment_intent.payment_failed" and payment.status in OPEN
    ):
        # One declined card does not close the Checkout session.
        payment.last_error_code = "PAYMENT_FAILED"
    if ev.status == "REVIEW_REQUIRED":
        ev.processed_at = None
    db.commit()
    return {"status": ev.status, "event_id": str(ev.id), "payment_id": str(payment.id)}


def record_cod(
    db: Session, order: Order, settings: Settings, amount: int, when: datetime
) -> Payment:
    """Caller holds the order lock and owns the transaction."""
    if (
        order.payment_method != "COD"
        or order.settled_payment_id
        or amount != order.total_amount
    ):
        raise HTTPException(409, "COD_RECEIPT_CONFLICT")
    receipt = Payment(
        transaction_code=next_transaction_code(db),
        order_id=order.id,
        provider="COD",
        environment=settings.app_env,
        payment_mode="TEST" if settings.app_env == "test" else "LIVE",
        idempotency_key=f"cod:{order.id}",
        expected_amount=order.total_amount,
        paid_amount=amount,
        status="SUCCEEDED",
        paid_at=when,
        requested_expires_at=order.payment_deadline,
    )
    db.add(receipt)
    db.flush()
    return receipt


def _flag_unknown(db: Session, payment_id: UUID) -> None:
    payment = db.get(Payment, payment_id, with_for_update=True, populate_existing=True)
    if payment and payment.status in OPEN:
        payment.status = "REVIEW_REQUIRED"
        payment.review_required = True
        if payment.review_reason not in (
            UNVERIFIED_ASYNC_FAILURE,
            PAID_AFTER_ASYNC_FAILURE,
            OTHER_PAYMENT_UNRESOLVED,
        ):
            payment.review_reason = "PROVIDER_OUTCOME_UNCERTAIN"
        payment.updated_at = datetime.now(UTC)
    db.commit()


def close_for_release(db: Session, settings: Settings, order_id: UUID) -> None:
    """Caller re-locks and checks the order and ALL attempts after network I/O."""
    ids = list(
        db.scalars(
            select(Payment.id).where(
                Payment.order_id == order_id,
                Payment.status.in_(OPEN) | Payment.unresolved_failure,
            )
        )
    )
    for pid in ids:
        try:
            reconcile_payment(
                db, settings=settings, admin=None, payment_id=pid, expire=True
            )
        except HTTPException as exc:
            db.rollback()
            raise HTTPException(409, "PAYMENT_REVIEW_REQUIRED") from exc


def reconcile_payment(
    db: Session,
    *,
    settings: Settings,
    admin: InternalAccount | None,
    payment_id: UUID,
    expire: bool = False,
    session_id: str | None = None,
    intent_id: str | None = None,
) -> dict[str, Any]:
    payment = db.get(Payment, payment_id, populate_existing=True)
    if not payment:
        raise HTTPException(404, "PAYMENT_NOT_FOUND")
    if (
        payment.provider != "STRIPE"
        or payment.environment != settings.app_env
        or payment.payment_mode != "TEST"
    ):
        raise HTTPException(409, "PAYMENT_SCOPE_MISMATCH")
    if (session_id and payment.session_id and session_id != payment.session_id) or (
        intent_id and payment.intent_id and intent_id != payment.intent_id
    ):
        raise HTTPException(409, "PAYMENT_REFERENCE_MISMATCH")
    oid, amount = payment.order_id, payment.expected_amount
    retry_held_receipt = payment.review_reason == OTHER_PAYMENT_UNRESOLVED
    sid = payment.session_id or session_id
    intent = payment.intent_id or intent_id
    actor_id = admin.id if admin else None
    if payment.status == "CREATING" and not payment.session_id:
        _flag_unknown(db, payment_id)
    else:
        db.commit()
    args = {"order_id": str(oid), "payment_id": str(payment_id)}
    if sid:
        args["session_id"] = sid
    elif intent:
        args["intent_id"] = intent

    def inspect() -> dict[str, Any]:
        info = stripe_client.inspect_checkout_session(settings, **args)
        _check_session(info, settings, oid, payment_id, amount, sid)
        if intent and intent != info.get("intent_id"):
            raise StripeUncertainError("Intent mismatch")
        return info

    try:
        info = inspect()
        sid = info["session_id"]
        if (
            expire
            and info.get("status") == "open"
            and info.get("payment_status") == "unpaid"
        ):
            args = {
                "order_id": str(oid),
                "payment_id": str(payment_id),
                "session_id": sid,
            }
            try:
                stripe_client.expire_checkout_session(settings, **args)
            except StripeClientError:
                # A timeout or a payment race still needs an authoritative read.
                pass
            info = inspect()
        state, paid = info.get("status"), info.get("payment_status")
        if (state, paid) not in (
            ("expired", "unpaid"),
            ("complete", "paid"),
            ("complete", "unpaid"),
            ("open", "unpaid"),
        ) or (expire and state == "open"):
            raise StripeUncertainError("Closure not confirmed")
    except RuntimeError as exc:
        _flag_unknown(db, payment_id)
        raise HTTPException(503, "PAYMENT_REVIEW_REQUIRED") from exc
    event_id = _reconciliation_id(payment_id, state, paid)
    if retry_held_receipt and paid == "paid":
        # Preserve the original held evidence; fresh proof after the hold is
        # lifted has its own deterministic event id for exactly one settlement.
        event_id += ":after-review"
    if state != "open":
        _lock_event(db, event_id)
    order = db.get(Order, oid, with_for_update=True, populate_existing=True)
    attempts = lock_attempts(db, oid)
    payment = next((p for p in attempts if p.id == payment_id), None)
    if (
        not order
        or not payment
        or (payment.session_id and payment.session_id != sid)
        or (payment.intent_id and payment.intent_id != info.get("intent_id"))
    ):
        raise HTTPException(409, "PAYMENT_REFERENCE_MISMATCH")
    already_disputed = payment.review_reason == PAID_AFTER_ASYNC_FAILURE
    held_receipt = payment.review_reason == OTHER_PAYMENT_UNRESOLVED and (
        paid != "paid" or blocks_another_attempt(attempts, payment_id)
    )
    disputed = already_disputed or (
        paid == "paid"
        and payment.status == "FAILED"
        and payment.last_error_code == ASYNC_PAYMENT_FAILED
    )
    if disputed:
        # A retry may already occupy the unique active slot. The review flag
        # blocks the order even while the earlier attempt must remain FAILED.
        if payment.status == "FAILED" and not any(p.status in OPEN for p in attempts):
            payment.status = "REVIEW_REQUIRED"
        payment.review_required = True
        payment.review_reason = PAID_AFTER_ASYNC_FAILURE
        payment.updated_at = datetime.now(UTC)
    elif held_receipt:
        # A held receipt may need multiple checks. Move it behind other due
        # attempts so it cannot monopolize the worker's limited batch.
        payment.updated_at = datetime.now(UTC)
    elif (
        payment.unresolved_failure
        and order.status == "PENDING_PAYMENT"
        and not any(p.status in OPEN for p in attempts)
    ):
        payment.status = "REVIEW_REQUIRED"
    if payment.status in OPEN and not disputed and not held_receipt:
        payment.session_id = sid
        payment.intent_id = info.get("intent_id") or payment.intent_id
        payment.updated_at = datetime.now(UTC)
        if (
            state == "open"
            and order.status == "PENDING_PAYMENT"
            and payment.review_reason != UNVERIFIED_ASYNC_FAILURE
        ):
            payment.status = "PENDING"
            payment.review_required = False
            payment.review_reason = None
    if actor_id:
        record_audit(
            db,
            actor_type="INTERNAL",
            internal_account_id=actor_id,
            actor_role="ADMIN",
            action="PAYMENT_RECONCILED",
            entity_type="PAYMENT",
            entity_id=str(payment_id),
            changes={"status": state, "payment_status": paid},
            reason=payment.review_reason if disputed or held_receipt else None,
        )
    if (
        already_disputed
        or held_receipt
        or state == "open"
        or (payment.status not in OPEN and not disputed)
    ):
        status = "REVIEW_REQUIRED" if disputed or held_receipt else payment.status
        db.commit()
        return {"payment_id": str(payment_id), "status": status}
    # Event -> order -> attempts remain locked until the evidence and the
    # resulting decision are durable. No provider call occurs inside this block.
    db.flush()
    result = apply_verified_payment_event(
        db,
        settings=settings,
        payload=PaymentWebhookEventRequest(
            version=1,
            request_id=event_id,
            provider="STRIPE",
            payment_mode="TEST",
            event_created_at=datetime.now(UTC),
            provider_event_id=event_id,
            environment=settings.app_env,
            event_type="checkout.session.expired"
            if state == "expired"
            else "checkout.session.completed",
            object_id=sid,
            order_id=oid,
            payment_id=payment_id,
            session_id=sid,
            intent_id=info.get("intent_id"),
            amount_total=amount,
            currency="VND",
            payment_status=paid,
        ),
    )
    if result["status"] == "DUPLICATE_IGNORED":
        # The duplicate path skips the event write. Still persist the audit entry.
        db.commit()
    return result
