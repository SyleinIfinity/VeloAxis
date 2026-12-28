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
from app.modules.payments.models import Payment, PaymentEvent
from app.modules.payments.schemas import PaymentWebhookEventRequest
from app.modules.users.models import Customer, InternalAccount
from app.modules.vouchers import service as voucher_service

OPEN = ("CREATING", "PENDING", "PROCESSING", "REVIEW_REQUIRED")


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
    current = db.get(Payment, pid, populate_existing=True)
    if not current or current.status != "PENDING" or info.get("status") != "open":
        raise HTTPException(409, "Phiên đã đóng hoặc đang chờ đối soát.")
    return CheckoutSessionResponse(
        payment_id=pid,
        transaction_code=current.transaction_code,
        status="PENDING",
        checkout_url=info["checkout_url"],
        session_id=sid,
        expires_at=current.provider_expires_at or current.requested_expires_at,
    )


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
    active = db.scalar(
        select(Payment).where(Payment.order_id == order.id, Payment.status.in_(OPEN))
    )
    if active and active.status == "PENDING" and active.session_id:
        return _resume(db, settings, active)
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
    tx_code = payment.transaction_code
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
        if res.get("status") != "open":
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
    except (StripeClientError, RuntimeError) as exc:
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

    # Re-lock payment before transitioning CREATING -> PENDING so an early webhook is never overwritten
    p_row = db.scalar(
        select(Payment)
        .where(Payment.id == payment_id)
        .with_for_update()
        .execution_options(populate_existing=True)
    )
    assert p_row is not None
    if p_row.session_id and p_row.session_id != res["session_id"]:
        raise HTTPException(409, "SESSION_MISMATCH")
    if not p_row.session_id and res.get("session_id"):
        p_row.session_id = str(res["session_id"])
    if not p_row.intent_id and res.get("intent_id"):
        p_row.intent_id = str(res["intent_id"])
    if res.get("expires_at") and p_row.provider_expires_at is None:
        try:
            p_row.provider_expires_at = datetime.fromisoformat(
                str(res["expires_at"]).replace("Z", "+00:00")
            )
        except ValueError:
            pass
    if p_row.status == "CREATING":
        p_row.status = "PENDING"
    p_row.updated_at = datetime.now(UTC)
    db.commit()
    return CheckoutSessionResponse(
        payment_id=payment_id,
        transaction_code=tx_code,
        status=p_row.status,  # type: ignore[arg-type]
        checkout_url=res.get("checkout_url") if p_row.status == "PENDING" else None,
        session_id=p_row.session_id,
        expires_at=p_row.provider_expires_at or p_row.requested_expires_at,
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

    # Serialize duplicate provider deliveries before touching orders or inserting the FK.
    db.execute(
        text("SELECT pg_advisory_xact_lock(hashtextextended(:key, 2))"),
        {"key": payload.provider_event_id},
    )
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
    if payload.payment_id is None and payload.session_id:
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
    payment = db.scalar(
        select(Payment)
        .where(Payment.id == payment_lookup.id)
        .with_for_update()
        .execution_options(populate_existing=True)
    )
    assert payment is not None

    db.add(ev)
    session_event = payload.event_type.startswith("checkout.session.")
    success = payload.event_type in (
        "checkout.session.completed",
        "checkout.session.async_payment_succeeded",
    )
    expired = payload.event_type == "checkout.session.expired"
    mismatch = (
        payment.environment != payload.environment
        or payment.payment_mode != payload.payment_mode
        or payment.provider != payload.provider
        or order.payment_method != "STRIPE"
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
            and payload.intent_id
            and payment.intent_id != payload.intent_id
        )
    )
    ev.status = "PROCESSED"
    ev.processed_at = now
    if mismatch:
        ev.status = "REVIEW_REQUIRED"
        ev.error_code = "PAYMENT_REFERENCE_MISMATCH"
    elif (success or expired) and (
        payload.amount_total != payment.expected_amount
        or payment.expected_amount != order.total_amount
        or (payload.currency or "").upper() != payment.currency
        or payment.currency != order.currency
        or payload.payment_status not in {"paid", "unpaid"}
        or (expired and payload.payment_status != "unpaid")
    ):
        ev.status = "REVIEW_REQUIRED"
        ev.error_code = "PAYMENT_EVIDENCE_MISMATCH"
        if payment.status in OPEN:
            payment.review_required = True
            payment.review_reason = ev.error_code
            payment.status = "REVIEW_REQUIRED"
    elif payment.status == "SUCCEEDED" and order.settled_payment_id == payment.id:
        pass
    elif (success or expired) and (
        order.status != "PENDING_PAYMENT"
        or order.settled_payment_id
        or payment.status not in OPEN
    ):
        ev.status = "REVIEW_REQUIRED"
        ev.error_code = "LATE_PAYMENT_EVENT"
    elif expired:
        payment.status = "EXPIRED"
        payment.session_id = payload.session_id
        payment.review_required = False
        payment.review_reason = None
        payment.updated_at = now
    elif success and payload.payment_status == "unpaid":
        payment.session_id = payload.session_id
        payment.status = "PROCESSING"
        payment.updated_at = now
    elif success and payload.payment_status == "paid":
        paid_amt = payload.amount_total
        payment.session_id = payload.session_id
        payment.intent_id = payload.intent_id or payment.intent_id
        payment.paid_amount = paid_amt
        payment.paid_at = now
        payment.status = "SUCCEEDED"
        payment.review_required = False
        payment.review_reason = None
        payment.last_error_code = None
        payment.updated_at = now
        order.settled_payment_id = payment.id
        order.paid_at = now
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
                reason=f"Stripe xác nhận thanh toán ({payment.transaction_code})",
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


def reconcile_payment(
    db: Session,
    *,
    settings: Settings,
    admin: InternalAccount | None,
    payment_id: UUID,
    expire: bool = False,
) -> dict[str, Any]:
    payment = db.get(Payment, payment_id)
    if not payment:
        raise HTTPException(404, "Không tìm thấy giao dịch thanh toán.")
    if payment.environment != settings.app_env or payment.payment_mode != "TEST":
        raise HTTPException(409, "PAYMENT_SCOPE_MISMATCH")
    if not payment.session_id:
        raise HTTPException(409, "Chưa có mã phiên Stripe, cần kiểm tra trên Stripe.")
    oid, sid, amount = payment.order_id, payment.session_id, payment.expected_amount
    actor_id = admin.id if admin else None
    args = {"order_id": str(oid), "payment_id": str(payment_id), "session_id": sid}
    db.commit()
    try:
        info = stripe_client.inspect_checkout_session(settings, **args)
        _check_session(info, settings, oid, payment_id, amount, sid)
        if (
            expire
            and info.get("status") == "open"
            and info.get("payment_status") == "unpaid"
        ):
            info = stripe_client.expire_checkout_session(settings, **args)
            _check_session(info, settings, oid, payment_id, amount, sid)
    except RuntimeError as exc:
        raise HTTPException(503, "Chưa xác nhận được trạng thái Stripe.") from exc
    if actor_id:
        record_audit(
            db,
            actor_type="INTERNAL",
            internal_account_id=actor_id,
            actor_role="ADMIN",
            action="PAYMENT_RECONCILED",
            entity_type="PAYMENT",
            entity_id=str(payment_id),
            changes={
                "status": info.get("status"),
                "payment_status": info.get("payment_status"),
            },
        )
    state = info.get("status")
    if state in ("expired", "complete") and info.get("payment_status") in (
        "paid",
        "unpaid",
    ):
        event_id = f"reconcile:{payment_id}:{state}:{info['payment_status']}"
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
                payment_status=info["payment_status"],
            ),
        )
        db.commit()
        return result
    db.refresh(payment, with_for_update=True)
    if payment.status in OPEN:
        payment.updated_at = datetime.now(UTC)
    status = payment.status
    db.commit()
    return {"payment_id": str(payment_id), "status": status}
