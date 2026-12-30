"""Overlapping attempts must not expose another payment link or settle twice."""

from datetime import UTC, datetime, timedelta
from uuid import UUID, uuid4

import pytest
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.integrations.stripe import client as stripe
from app.modules.inventory.models import InventoryReservation
from app.modules.notifications.models import EmailOutbox
from app.modules.orders import customer_router
from app.modules.orders.models import Order
from app.modules.payments.models import Payment, PaymentEvent
from app.modules.payments.service import reconcile_payment
from app.modules.reporting.service import get_admin_summary
from tests.integration.test_accounts_03 import env as env
from tests.integration.test_cart_orders_03 import (
    ADMIN,
    BIKE,
    DIRECTORY,
    ORDERS,
    SETTINGS,
    attempt,
    body,
    change,
    movements,
    order,
    redemption,
    session_info,
    stripe_event,
    voucher_order,
)
from tests.integration.test_cart_orders_03 import ctx as ctx
from tests.integration.test_cart_orders_03 import engine as engine


def failed_first_attempt(client, db):
    data = order(client, voucher_order(client))
    first = attempt(db, data)
    assert stripe_event(db, first, "completed") == "PROCESSED"
    assert stripe_event(db, first, "async_payment_failed") == "PROCESSED"
    return data, first


def review_first(db, first, monkeypatch):
    info = session_info(first, paid=True)
    with monkeypatch.context() as patch:
        patch.setattr(stripe, "inspect_checkout_session", lambda *_a, **_k: info)
        result = reconcile_payment(
            db, settings=SETTINGS, admin=None, payment_id=first.id
        )
    assert result["status"] == "REVIEW_REQUIRED"


def mail_count(db, oid):
    return db.scalar(
        select(func.count())
        .select_from(EmailOutbox)
        .where(
            EmailOutbox.order_id == oid,
            EmailOutbox.event_type == "ORDER_PAYMENT_SUCCEEDED",
        )
    )


def assert_held(db, oid, revenue):
    db.expire_all()
    current = db.get(Order, oid)
    assert current.status == "PENDING_PAYMENT"
    assert current.paid_at is current.settled_payment_id is None
    assert movements(db, oid) == ["RESERVE"]
    assert db.get(InventoryReservation, (oid, BIKE)).status == "RESERVED"
    assert redemption(db, oid).status == "HELD"
    assert mail_count(db, oid) == 0
    assert get_admin_summary(db).paid_revenue_vnd == revenue


@pytest.mark.parametrize("resume", [False, True])
def test_hold_while_opening_another_session(ctx, monkeypatch, resume):
    client, db, _, _ = ctx
    data, first = failed_first_attempt(client, db)
    revenue = get_admin_summary(db).paid_revenue_vnd
    if resume:
        second = attempt(db, data)
        sid = second.session_id
        intent = second.intent_id
    else:
        sid = "cs_" + uuid4().hex
        intent = None
    calls = []
    closed = False

    def response(settings, **kw):
        assert not db.in_transaction()
        if not calls:
            review_first(db, first, monkeypatch)
        calls.append(kw["payment_id"])
        return {
            "session_id": sid,
            "intent_id": intent,
            "metadata": {
                "environment": "test",
                "order_id": data["id"],
                "payment_id": kw["payment_id"],
            },
            "status": "expired" if closed else "open",
            "payment_status": "unpaid",
            "currency": "vnd",
            "amount_total": data["total"],
            "checkout_url": "https://checkout.stripe.com/unsafe",
        }

    def expire(settings, **kw):
        nonlocal closed
        assert not db.in_transaction() and kw["session_id"] == sid
        closed = True
        return response(settings, **kw)

    monkeypatch.setattr(stripe, "inspect_checkout_session", response)
    monkeypatch.setattr(stripe, "create_checkout_session", response)
    monkeypatch.setattr(stripe, "expire_checkout_session", expire)
    result = client.post(f"{ORDERS}/{data['id']}/checkout")
    assert result.status_code == 409 and "checkout_url" not in result.json(), (
        result.text
    )
    assert closed
    second = db.get(Payment, UUID(calls[0]), populate_existing=True)
    assert second.session_id == sid and second.status == "EXPIRED"
    assert_held(db, first.order_id, revenue)


@pytest.mark.parametrize("expiry", ["expired", "invalid"])
def test_resume_checks_current_provider_expiry(ctx, monkeypatch, expiry):
    client, db, _, _ = ctx
    data = order(client, voucher_order(client))
    payment = attempt(db, data)
    now = datetime.now(UTC)
    payment.provider_expires_at = now + timedelta(minutes=30)
    db.commit()
    evidence = session_info(payment, paid=False) | {
        "status": "open",
        "checkout_url": "https://checkout.stripe.com/unsafe",
        "expires_at": (now - timedelta(minutes=1)).isoformat()
        if expiry == "expired"
        else "invalid",
    }

    def expire(*args, **kwargs):
        assert not db.in_transaction()
        evidence["status"] = "expired"
        return evidence

    monkeypatch.setattr(stripe, "inspect_checkout_session", lambda *a, **kw: evidence)
    monkeypatch.setattr(stripe, "expire_checkout_session", expire)
    result = client.post(f"{ORDERS}/{data['id']}/checkout")
    assert result.status_code == 409 and "checkout_url" not in result.json()
    assert movements(db, payment.order_id) == ["RESERVE"]
    assert redemption(db, payment.order_id).status == "HELD"


@pytest.mark.parametrize("source", ["webhook", "reconcile"])
def test_second_paid_while_first_in_review(ctx, monkeypatch, source):
    client, db, _, _ = ctx
    data, first = failed_first_attempt(client, db)
    oid = first.order_id
    second = attempt(db, data)
    revenue = get_admin_summary(db).paid_revenue_vnd
    review_first(db, first, monkeypatch)
    paid = session_info(second, paid=True)
    monkeypatch.setattr(stripe, "inspect_checkout_session", lambda *a, **kw: paid)
    event_id = "evt_" + uuid4().hex

    def notify():
        if source == "webhook":
            return stripe_event(
                db, second, "completed", paid=True, provider_event_id=event_id
            )
        return reconcile_payment(
            db, settings=SETTINGS, admin=None, payment_id=second.id
        )["status"]

    assert notify() == "REVIEW_REQUIRED"
    assert notify() in ("DUPLICATE_IGNORED", "REVIEW_REQUIRED")
    assert stripe_event(db, second, "expired") == "REVIEW_REQUIRED"
    assert_held(db, oid, revenue)
    assert second.review_required and second.paid_amount == data["total"]
    assert second.paid_at and second.session_id == paid["session_id"]
    assert db.scalar(
        select(PaymentEvent.id).where(
            PaymentEvent.payment_id == second.id,
            PaymentEvent.status == "REVIEW_REQUIRED",
        )
    )
    url = f"{ORDERS}/{oid}"
    assert client.get(url).json()["payment_status"] == "REVIEW_REQUIRED"
    assert client.post(url + "/checkout").status_code == 409

    # Simulate the separate review closing A with authoritative proof of non-payment.
    # Until then, neither a retry nor a late unpaid event can clear the hold on B.
    first.review_required = False
    first.review_reason = None
    db.commit()
    for _ in range(2):
        reconcile_payment(db, settings=SETTINGS, admin=None, payment_id=second.id)
    db.expire_all()
    assert db.get(Order, oid).settled_payment_id == second.id
    assert movements(db, oid) == ["CONSUME", "RESERVE"]
    assert redemption(db, oid).status == "USED"
    assert mail_count(db, oid) == 1
    assert get_admin_summary(db).paid_revenue_vnd == revenue + data["total"]


def test_late_conflict_freezes_an_already_confirmed_order(ctx, monkeypatch):
    client, db, _, _ = ctx
    data, first = failed_first_attempt(client, db)
    second = attempt(db, data)
    assert stripe_event(db, second, "completed", paid=True) == "PROCESSED"
    review_first(db, first, monkeypatch)
    url = ADMIN + data["id"]
    current = client.get(url).json()
    assert (
        current["status"] == "CONFIRMED"
        and current["payment_status"] == "REVIEW_REQUIRED"
    )
    result = client.post(
        url + "/transitions",
        json={
            "version": current["version"],
            "to_status": "PREPARING",
            "reason": "Chuẩn bị",
        },
    )
    assert result.status_code == 409, result.text
    assert client.get(url).json()["status"] == "CONFIRMED"


@pytest.mark.parametrize("resume", [True, False])
def test_other_connection_commits_dispute_before_link_returns(env, monkeypatch, resume):
    """Hold the HTTP response while a separate PostgreSQL connection changes A."""
    client = env.client("buyer")
    client.headers["X-Expected-Customer-Id"] = str(env.ids["buyer"])
    monkeypatch.setattr(customer_router, "get_locations", lambda _: DIRECTORY)
    data = order(client, body(method="STRIPE"))
    url = f"{ORDERS}/{data['id']}"
    closed = False
    with (
        env.engine.connect() as independent,
        Session(independent, expire_on_commit=False) as db,
    ):
        first = attempt(db, data)
        stripe_event(db, first, "completed")
        stripe_event(db, first, "async_payment_failed")
        second = attempt(db, data) if resume else None
        sid = second.session_id if second else "cs_" + uuid4().hex

        def inspect(settings, **kw):
            if not first.review_required:
                # The new attempt has already committed. The request is still
                # waiting for the Stripe provider when this second writer runs.
                assert db.get(Payment, UUID(kw["payment_id"])) is not None
                review_first(db, first, monkeypatch)
            return {
                "session_id": sid,
                "intent_id": second.intent_id if second else None,
                "metadata": {
                    "environment": "test",
                    "order_id": data["id"],
                    "payment_id": kw["payment_id"],
                },
                "status": "expired" if closed else "open",
                "payment_status": "unpaid",
                "currency": "vnd",
                "amount_total": data["total"],
                "checkout_url": "https://checkout.stripe.com/test",
            }

        def expire(settings, **kw):
            nonlocal closed
            closed = True
            return inspect(settings, **kw)

        monkeypatch.setattr(stripe, "create_checkout_session", inspect)
        monkeypatch.setattr(stripe, "inspect_checkout_session", inspect)
        monkeypatch.setattr(stripe, "expire_checkout_session", expire)
        result = client.post(url + "/checkout")
        assert result.status_code == 409 and "checkout_url" not in result.json()
        assert closed and first.review_reason == "PAID_AFTER_ASYNC_FAILURE"
        current = client.get(url).json()
        assert (
            not current["checkout_eligible"]
            and current["payment_status"] == "REVIEW_REQUIRED"
        )
        assert movements(db, first.order_id) == ["RESERVE"]
        # Model an independent resolution so this shared test SKU is released.
        first.review_required = False
        first.review_reason = None
        db.commit()
        assert client.post(url + "/cancel").status_code == 200


def test_disputed_completed_order_blocks_new_refund_but_allows_inspection(
    ctx, monkeypatch
):
    client, db, _, _ = ctx
    data, first = failed_first_attempt(client, db)
    second = attempt(db, data)
    assert stripe_event(db, second, "completed", paid=True) == "PROCESSED"
    current = client.get(ADMIN + data["id"]).json()
    for state in ("PREPARING", "SHIPPING", "COMPLETED"):
        current = change(client, current, state)
    review_first(db, first, monkeypatch)
    refund_url = f"/api/v1/admin/payments/{second.id}/refund"
    calls = []

    def provider(settings, **kw):
        assert not db.in_transaction()
        calls.append(kw["operation"])
        raise stripe.StripeUncertainError("timeout")

    def request_refund():
        return client.post(refund_url, json={"reason": "Hoàn đủ tiền"})

    monkeypatch.setattr(stripe, "refund_command", provider)
    assert request_refund().status_code == 409 and not calls
    first.review_required = False
    first.review_reason = None
    first.status = "FAILED"
    db.commit()
    assert request_refund().json()["status"] == "REVIEW_REQUIRED"
    first.review_required = True
    first.review_reason = "PAID_AFTER_ASYNC_FAILURE"
    db.commit()
    assert request_refund().json()["status"] == "REVIEW_REQUIRED"
    assert calls == ["create", "inspect"]
