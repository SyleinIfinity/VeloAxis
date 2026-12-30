"""Integration tests for Mục 08: atomic rollback, idempotency, payment races, and expiry job."""

from __future__ import annotations

from datetime import UTC, datetime, timedelta
from unittest.mock import Mock
from uuid import UUID, uuid4

import pytest
from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.core.security import hash_password
from app.db.session import database_engine
from app.integrations.locations import parse_directory
from app.integrations.stripe import client as stripe_client
from app.jobs.order_expiry import expire_overdue_orders
from app.modules.checkout import service as checkout_service
from app.modules.checkout.schemas import (
    CheckoutItemInput,
    CreateOrderRequest,
    RecipientInput,
    ShippingAddressInput,
)
from app.modules.inventory.models import Inventory, InventoryReservation
from app.modules.notifications.models import EmailOutbox
from app.modules.orders import service as order_service
from app.modules.orders.models import Order
from app.modules.payments import service as payment_service
from app.modules.payments.models import Payment
from app.modules.payments.schemas import PaymentWebhookEventRequest
from app.modules.users.models import Customer

DIRECTORY = parse_directory(
    [
        {
            "code": "48",
            "name": "Đà Nẵng",
            "wards": [{"code": "20227", "name": "Hải Châu"}],
        }
    ]
)


@pytest.fixture(scope="module")
def tx_engine(test_database_url):
    engine = database_engine(test_database_url.get_secret_value(), migration=True)
    try:
        yield engine
    finally:
        engine.dispose()


def _new_customer(db: Session, tag: str) -> Customer:
    cust = Customer(
        customer_code=f"KH-T{tag[:5].upper()}",
        username=f"tx_{tag}",
        email=f"tx-{tag}@veloaxis.local",
        password_hash=hash_password("TxPass@123"),
        full_name="Khách Giao Dịch",
        status="ACTIVE",
        email_verified_at=datetime.now(UTC),
    )
    db.add(cust)
    db.commit()
    db.refresh(cust)
    return cust


def _order_req(
    items: list[tuple[str, int]],
    *,
    method: str = "STRIPE",
    voucher_id: UUID | None = None,
) -> CreateOrderRequest:
    return CreateOrderRequest(
        items=[CheckoutItemInput(variant_id=v, quantity=q) for v, q in items],
        recipient=RecipientInput(full_name="Khách Giao Dịch", phone="0905111222"),
        shipping_address=ShippingAddressInput(
            province_code="48",
            province_name="Đà Nẵng",
            ward_code="20227",
            ward_name="Hải Châu",
            street_address="99 Bạch Đằng",
        ),
        payment_method=method,  # type: ignore[arg-type]
        voucher_id=voucher_id,
    )


def test_atomic_rollback_and_idempotency_on_order_creation(tx_engine) -> None:
    tag = uuid4().hex[:8]
    with Session(tx_engine) as db:
        cust = _new_customer(db, tag)
        inv_before = db.get(Inventory, "ZFL-SP-BLK-650")
        assert inv_before is not None
        reserved_before = inv_before.reserved

        # Line 1 valid, line 2 unavailable -> entire transaction rolls back cleanly
        with pytest.raises(HTTPException) as exc:
            checkout_service.create_order(
                db,
                directory=DIRECTORY,
                customer=cust,
                payload=_order_req([("ZFL-SP-BLK-650", 1), ("NON-EXISTENT-SKU", 1)]),
                idempotency_key=f"tx-rollback-{tag}",
            )
        assert exc.value.status_code == 409
        db.rollback()

        inv_after = db.get(Inventory, "ZFL-SP-BLK-650")
        assert inv_after is not None
        assert inv_after.reserved == reserved_before

        # Valid idempotent create_order: replay returns identical order, conflict payload -> 409
        req = _order_req([("ZFL-SP-BLK-650", 1)], method="COD")
        o1 = checkout_service.create_order(
            db,
            directory=DIRECTORY,
            customer=cust,
            payload=req,
            idempotency_key=f"tx-idem-{tag}",
        )
        o2 = checkout_service.create_order(
            db,
            directory=DIRECTORY,
            customer=cust,
            payload=req,
            idempotency_key=f"tx-idem-{tag}",
        )
        assert o1.id == o2.id
        with pytest.raises(HTTPException) as conflict:
            checkout_service.create_order(
                db,
                directory=DIRECTORY,
                customer=cust,
                payload=_order_req([("ZFL-SP-BLK-650", 2)], method="COD"),
                idempotency_key=f"tx-idem-{tag}",
            )
        assert conflict.value.status_code == 409

        # Cancel COD releases reservation & enqueues ORDER_STATUS_UPDATED outbox
        cancelled = order_service.cancel_order_by_customer(
            db, customer=cust, order_id=o1.id
        )
        assert cancelled.status == "CANCELLED"
        db.expire_all()
        assert db.get(Inventory, "ZFL-SP-BLK-650").reserved == reserved_before
        res_row = db.get(InventoryReservation, (o1.id, "ZFL-SP-BLK-650"))
        assert res_row is not None and res_row.status == "RELEASED"
        mail = db.scalars(
            select(EmailOutbox).where(
                EmailOutbox.order_id == o1.id,
                EmailOutbox.event_type == "ORDER_STATUS_UPDATED",
            )
        ).first()
        assert mail is not None and mail.payload.get("status") == "CANCELLED"


def test_payment_uncertain_review_currency_mismatch_and_expiry_job(
    tx_engine, monkeypatch: pytest.MonkeyPatch
) -> None:
    tag = uuid4().hex[:8]
    settings = Settings(
        _env_file=None,
        app_env="test",
        checkout_function_url="http://127.0.0.1:8081",
    )
    with Session(tx_engine) as db:
        cust = _new_customer(db, tag)
        order_dto = checkout_service.create_order(
            db,
            directory=DIRECTORY,
            customer=cust,
            payload=_order_req([("GNT-CTD3-BLK-M", 1)], method="STRIPE"),
            idempotency_key=f"tx-pay-{tag}",
        )

        # Uncertain Stripe network timeout -> Payment becomes REVIEW_REQUIRED & blocks cancel!
        monkeypatch.setattr(
            stripe_client,
            "create_checkout_session",
            Mock(side_effect=stripe_client.StripeUncertainError("timeout")),
        )
        with pytest.raises(HTTPException) as err:
            payment_service.start_order_checkout(
                db,
                settings=settings,
                customer=cust,
                order_id=order_dto.id,
                idempotency_key=f"tx-pay-attempt-{tag}",
            )
        assert err.value.status_code == 503
        p = db.scalars(select(Payment).where(Payment.order_id == order_dto.id)).one()
        assert p.status == "REVIEW_REQUIRED"
        assert p.review_required is True

        # Cancel MUST be blocked while REVIEW_REQUIRED payment exists
        with pytest.raises(HTTPException) as blocked:
            order_service.cancel_order_by_customer(
                db, customer=cust, order_id=order_dto.id
            )
        assert blocked.value.status_code == 409

        # Currency mismatch on webhook flags REVIEW_REQUIRED and does NOT settle order
        res_bad = payment_service.apply_verified_payment_event(
            db,
            settings=settings,
            payload=PaymentWebhookEventRequest(
                version=1,
                request_id=tag,
                provider="STRIPE",
                payment_mode="TEST",
                event_created_at=datetime.now(UTC),
                session_id=f"cs_curr_{tag}",
                provider_event_id=f"evt_curr_{tag}",
                environment="test",
                event_type="checkout.session.completed",
                object_id=f"cs_curr_{tag}",
                order_id=order_dto.id,
                payment_id=p.id,
                amount_total=order_dto.total,
                currency="USD",
                payment_status="paid",
            ),
        )
        assert res_bad["status"] == "REVIEW_REQUIRED"
        order_row = db.get(Order, order_dto.id)
        assert order_row is not None and order_row.status == "PENDING_PAYMENT"

        # Separate overdue order with NO active payment gets expired cleanly by expire_overdue_orders()
        overdue_dto = checkout_service.create_order(
            db,
            directory=DIRECTORY,
            customer=cust,
            payload=_order_req([("ZFL-SP-BLK-650", 1)], method="STRIPE"),
            idempotency_key=f"tx-exp-{tag}",
        )
        overdue = db.get(Order, overdue_dto.id)
        assert overdue is not None
        overdue.payment_deadline = datetime.now(UTC) - timedelta(minutes=5)
        db.commit()

        count = expire_overdue_orders(db, limit=50)
        assert count >= 1
        db.expire_all()
        assert db.get(Order, overdue_dto.id).status == "EXPIRED"
        assert (
            db.get(InventoryReservation, (overdue_dto.id, "ZFL-SP-BLK-650")).status
            == "RELEASED"
        )


@pytest.mark.parametrize(
    "case",
    ["missing", "order", "session", "unpaid", "valid", "timeout", "resume_expire"],
)
def test_stripe_evidence(tx_engine, monkeypatch, case):
    tag = uuid4().hex[:8]
    settings = Settings(_env_file=None, app_env="test")
    with Session(tx_engine, expire_on_commit=False) as db:
        customer = _new_customer(db, tag)
        order = checkout_service.create_order(
            db,
            directory=DIRECTORY,
            customer=customer,
            payload=_order_req([("GNT-CTD3-BLK-S", 1)]),
            idempotency_key=tag,
        )

        def create(settings, **kw):
            assert not db.in_transaction()
            return {
                "session_id": "cs_" + tag,
                "status": "open",
                "payment_status": "unpaid",
                "currency": "vnd",
                "amount_total": order.total,
                "checkout_url": "https://checkout.stripe.com/test",
                "metadata": {
                    "environment": "test",
                    "order_id": str(order.id),
                    "payment_id": kw["payment_id"],
                },
            }

        if case == "timeout":
            provider = Mock(side_effect=stripe_client.StripeUncertainError("timeout"))
            monkeypatch.setattr(stripe_client, "create_checkout_session", provider)
            for code in (503, 409):
                with pytest.raises(HTTPException) as exc:
                    payment_service.start_order_checkout(
                        db,
                        settings=settings,
                        customer=customer,
                        order_id=order.id,
                        idempotency_key=tag,
                    )
                assert exc.value.status_code == code
                db.rollback()
            provider.assert_called_once()
            row = db.get(Order, order.id)
            row.payment_deadline = datetime.now(UTC) - timedelta(minutes=1)
            db.commit()
            expire_overdue_orders(db)
            assert db.get(Order, order.id).status == "PENDING_PAYMENT"
            assert (
                db.scalar(select(Payment.status).where(Payment.order_id == order.id))
                == "REVIEW_REQUIRED"
            )
            return
        monkeypatch.setattr(stripe_client, "create_checkout_session", create)
        attempt = payment_service.start_order_checkout(
            db,
            settings=settings,
            customer=customer,
            order_id=order.id,
            idempotency_key=tag,
        )
        if case == "resume_expire":
            closed = False

            def inspect(settings, **kw):
                return dict(
                    create(settings, **kw),
                    payment_status="unpaid",
                    status="expired" if closed else "open",
                )

            def expire(settings, **kw):
                nonlocal closed
                closed = True
                return inspect(settings, **kw)

            monkeypatch.setattr(stripe_client, "inspect_checkout_session", inspect)
            monkeypatch.setattr(stripe_client, "expire_checkout_session", expire)
            again = payment_service.start_order_checkout(
                db,
                settings=settings,
                customer=customer,
                order_id=order.id,
                idempotency_key=tag,
            )
            assert again.payment_id == attempt.payment_id
            row = db.get(Order, order.id)
            row.payment_deadline = datetime.now(UTC) - timedelta(minutes=1)
            db.commit()
            payment_service.reconcile_payment(
                db,
                settings=settings,
                admin=None,
                payment_id=attempt.payment_id,
                expire=True,
            )
            expire_overdue_orders(db)
            db.expire_all()
            assert db.get(Order, order.id).status == "EXPIRED"
            assert (
                db.get(InventoryReservation, (order.id, "GNT-CTD3-BLK-S")).status
                == "RELEASED"
            )
            return
        sid = "cs_bad" if case == "session" else attempt.session_id
        evidence = (
            {}
            if case == "missing"
            else {
                "amount_total": order.total,
                "currency": "VND",
                "payment_status": "unpaid" if case == "unpaid" else "paid",
            }
        )
        event = PaymentWebhookEventRequest(
            version=1,
            provider="STRIPE",
            environment="test",
            payment_mode="TEST",
            event_created_at=datetime.now(UTC),
            request_id=tag,
            provider_event_id=tag,
            event_type="checkout.session.completed",
            object_id=sid,
            session_id=sid,
            payment_id=attempt.payment_id,
            order_id=uuid4() if case == "order" else order.id,
            **evidence,
        )
        payment_service.apply_verified_payment_event(
            db, settings=settings, payload=event
        )
        db.expire_all()
        assert db.get(Order, order.id).status == (
            "CONFIRMED" if case == "valid" else "PENDING_PAYMENT"
        )
        assert (db.get(Payment, attempt.payment_id).status == "SUCCEEDED") == (
            case == "valid"
        )
        assert (
            payment_service.apply_verified_payment_event(
                db, settings=settings, payload=event
            )["status"]
            == "DUPLICATE_IGNORED"
        )


def test_outbox_claim_and_uncertain_delivery(tx_engine, monkeypatch):
    from app.integrations.mail import client
    from app.modules.notifications.service import dispatch_outbox_entry, enqueue_email

    settings = Settings(_env_file=None, app_env="test")
    with Session(tx_engine, expire_on_commit=False) as db:
        tag = uuid4().hex[:10]
        order = checkout_service.create_order(
            db,
            directory=DIRECTORY,
            customer=_new_customer(db, tag),
            payload=_order_req([("ZFL-SP-BLK-650", 1)], method="COD"),
            idempotency_key=f"mail-{tag}",
        )
        entry = enqueue_email(
            db,
            settings=settings,
            order_id=order.id,
            event_type="ORDER_STATUS_UPDATED",
            dedup_key=uuid4().hex,
            recipient=db.get(Order, order.id).customer_email,
            payload={"status": db.get(Order, order.id).status},
        )
        entry_id = entry.id

        def deliver(*args, **kw):
            assert not db.in_transaction()
            with Session(tx_engine) as other:
                row = other.get(EmailOutbox, entry_id)
                assert row.status == "SENDING"
                assert not dispatch_outbox_entry(other, settings, row)
            return False

        monkeypatch.setattr(client, "deliver_mail", deliver)
        assert not dispatch_outbox_entry(db, settings, entry)
        assert entry.status == "OUTCOME_UNKNOWN"
