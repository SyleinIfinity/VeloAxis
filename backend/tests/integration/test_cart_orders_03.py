"""Task 03 HTTP regression tests. Each scenario rolls back its own PostgreSQL transaction."""

from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime, timedelta
from threading import Barrier
from uuid import UUID, uuid4

import pytest
from fastapi import HTTPException
from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.core.security import hash_token
from app.db.session import database_engine, get_db
from app.integrations.locations import parse_directory
from app.integrations.stripe import client as stripe
from app.jobs.order_expiry import expire_overdue_orders
from app.main import create_app
from app.modules.auth.dependencies import (
    require_admin,
    require_staff_or_admin,
)
from app.modules.auth.repository import create_customer_session
from app.modules.cart.schemas import AddItem
from app.modules.cart.service import CustomerCart
from app.modules.catalog.models import Category, Product, ProductVariant
from app.modules.checkout.schemas import CreateOrderRequest
from app.modules.checkout.service import create_order
from app.modules.inventory.models import Inventory, InventoryReservation, StockMovement
from app.modules.notifications.models import EmailOutbox
from app.modules.orders.models import Order
from app.modules.payments.models import Payment, PaymentEvent
from app.modules.payments.schemas import PaymentWebhookEventRequest
from app.modules.payments.service import apply_verified_payment_event, reconcile_payment
from app.modules.reporting.service import get_admin_summary
from app.modules.users.models import Customer, CustomerAddress, InternalAccount
from app.modules.vouchers.models import VoucherRedemption

SKU = "ZFL-SP-BLK-650"
OTHER = "ZFL-SP-BLK-800"
BIKE = "GNT-CTD3-BLK-M"
CART = "/api/v1/me/cart"
ORDERS = "/api/v1/orders"
QUOTE = "/api/v1/checkout/quote"
ADMIN = "/api/v1/admin/orders/"
CSRF = {"X-Requested-With": "VeloAxis"}
DIRECTORY = parse_directory(
    [{"code": 48, "name": "Đà Nẵng", "wards": [{"code": 20227, "name": "Hải Châu"}]}]
)
SETTINGS = Settings(_env_file=None, app_env="test", database_url=None)


def customer(db):
    tag = uuid4().hex[:10]
    c = Customer(
        customer_code="KH-" + tag.upper(),
        username="bin_" + tag,
        email=tag + "@example.test",
        status="ACTIVE",
        full_name="Khách thử",
        email_verified_at=datetime.now(UTC),
    )
    db.add(c)
    db.flush()
    return c


@pytest.fixture(scope="module")
def engine(test_database_url):
    engine = database_engine(test_database_url.get_secret_value(), migration=True)
    yield engine
    engine.dispose()


@pytest.fixture
def ctx(engine):
    with engine.connect() as conn:
        transaction = conn.begin()
        with Session(
            conn, join_transaction_mode="create_savepoint", expire_on_commit=False
        ) as db:
            db.info["environment"] = "test"
            owner = customer(db)
            token = uuid4().hex
            create_customer_session(
                db,
                token_hash=hash_token(token),
                customer_id=owner.id,
                expires=datetime.now(UTC) + timedelta(hours=1),
            )
            admin = db.scalar(
                select(InternalAccount).where(
                    InternalAccount.role_code == "ADMIN",
                    InternalAccount.status == "ACTIVE",
                )
            )
            staff = db.scalar(
                select(InternalAccount).where(
                    InternalAccount.role_code == "STAFF",
                    InternalAccount.status == "ACTIVE",
                )
            )
            db.commit()
            app = create_app(SETTINGS)
            app.state.locations_cache.get = lambda settings: DIRECTORY

            def database():
                try:
                    yield db
                except Exception:
                    db.rollback()
                    raise

            app.dependency_overrides.update(
                {
                    get_db: database,
                    require_admin: lambda: admin,
                    require_staff_or_admin: lambda: staff,
                }
            )
            with TestClient(app, headers=CSRF) as client:
                client.cookies.set(SETTINGS.session_cookie_name, token)
                client.headers["X-Expected-Customer-Id"] = str(owner.id)
                yield client, db, owner, staff
        transaction.rollback()


def body(sku=SKU, qty=1, method="COD"):
    return {
        "items": [{"variant_id": sku, "quantity": qty}],
        "recipient": {"full_name": "Nguyễn A", "phone": "+84905123456"},
        "shipping_address": {
            "province_code": "48",
            "ward_code": "20227",
            "province_name": "fake",
            "street_address": "12 Trần Phú",
        },
        "payment_method": method,
    }


def order(client, data=None, key=None):
    response = client.post(
        ORDERS, json=data or body(), headers={"Idempotency-Key": key or uuid4().hex}
    )
    assert response.status_code == 201, response.text
    return response.json()


def change(client, current, status):
    response = client.post(
        ADMIN + current["id"] + "/transitions",
        json={
            "to_status": status,
            "version": current["version"],
            "reason": "Công khai",
            "internal_note": "SECRET",
        },
    )
    assert response.status_code == 200, response.text
    return response.json()


def test_input_snapshot_and_catalog(ctx):
    client, db, owner, _ = ctx

    def post(data):
        return client.post(ORDERS, json=data, headers={"Idempotency-Key": uuid4().hex})

    owner.email_verified_at = None
    db.commit()
    assert post(body()).status_code == 403
    owner.email_verified_at = datetime.now(UTC)
    db.commit()
    for patch in (
        {"email": "other@example.test"},
        {"phone": "abc1234567"},
        {"phone": "0123456789"},
        {"phone": "+840905123456"},
    ):
        data = body()
        data["recipient"].update(patch)
        assert post(data).status_code == 422
    for patch in (
        {"province_code": ""},
        {"ward_code": "00000"},
        {"street_address": "    "},
    ):
        data = body()
        data["shipping_address"].update(patch)
        assert post(data).status_code == 422
    saved = CustomerAddress(
        customer_id=owner.id,
        recipient_name="Khách lưu",
        recipient_phone="0905123456",
        address_line="34 Trần Phú",
        province_code="48",
        ward_code="20227",
        province_name="old",
        ward_name="old",
    )
    db.add(saved)
    db.commit()
    data = {
        "items": body()["items"],
        "address_id": str(saved.id),
    }
    quote = client.post(QUOTE, json=data)
    assert quote.status_code == 200
    version = quote.json()["address_version"]
    result = order(client, data | {"address_version": version})
    assert (
        result["email"] == owner.email
        and result["recipient"]["full_name"] == "Khách lưu"
    )
    assert result["shipping_address"]["province_name"] == "Đà Nẵng"
    saved.customer_id = customer(db).id
    db.commit()
    assert client.post(QUOTE, json=data).status_code == post(data).status_code == 404
    category = db.get(
        Category, db.get(Product, db.get(ProductVariant, SKU).product_id).category_id
    )
    category.is_active = False
    db.commit()
    for r in (post(body()), client.post(QUOTE, json={"items": body()["items"]})):
        assert r.status_code == 409 and r.json()["code"] == "PRODUCT_UNAVAILABLE"
    category.is_active = True
    db.commit()
    assert order(client)["recipient"]["phone"] == "0905123456"


def test_cart_merge_selection_and_checkout(ctx):
    client, db, owner, _ = ctx

    def edit(method, route, version, data=None, code=200):
        r = client.request(
            method, CART + route, headers={"X-Cart-Version": str(version)}, json=data
        )
        assert r.status_code == code, r.text
        return r.json()

    assert client.get(CART).json()["version"] == 0
    item = {"variant_id": SKU, "quantity": 2}
    assert client.post(CART + "/items", json=item).status_code == 422
    assert edit("POST", "/items", 0, item)["version"] == 1
    assert edit("POST", "/items", 0, item, 409)["code"] == "CART_VERSION_CONFLICT"
    edit("POST", "/items", 1, dict(item, quantity=10), 422)
    edit("PATCH", "/items/" + SKU, 1, {"selected": False})
    merge = {
        "items": [
            dict(item, quantity=3),
            {"variant_id": OTHER, "quantity": 1},
            {"variant_id": "missing", "quantity": 1},
        ]
    }
    result = edit("POST", "/merge", 2, merge)
    assert result["version"] == 3 and result["synced_variant_ids"] == [SKU, OTHER]
    assert result["rejected"] == [
        {"variant_id": "missing", "reason": "PRODUCT_UNAVAILABLE"}
    ]
    assert result["items"][0]["quantity"] == 3 and not result["items"][0]["selected"]
    assert edit("POST", "/merge", 3, merge)["version"] == 3
    assert (
        client.post(
            QUOTE, json={"items": body()["items"], "cart_version": 3}
        ).status_code
        == 409
    )
    payload = dict(body(OTHER), cart_version=3)
    assert (
        client.post(QUOTE, json={"items": payload["items"], "cart_version": 3}).json()[
            "total"
        ]
        == result["subtotal"]
    )
    assert (
        client.post(
            ORDERS,
            json=dict(payload, expected_total=1),
            headers={"Idempotency-Key": "bad"},
        ).status_code
        == 409
    )
    order(client)
    assert client.get(CART).json()["version"] == 3
    created = order(client, payload, "once")
    assert client.get(CART).json()["version"] == 4
    edit("POST", "/items", 4, {"variant_id": OTHER, "quantity": 1})
    assert order(client, payload, "once")["id"] == created["id"]
    assert client.get(CART).json()["version"] == 5
    assert edit("PATCH", "/selection", 5, {"selected": True})["total_quantity"] == 4
    inv = db.get(Inventory, SKU)
    inv.on_hand = inv.reserved
    db.commit()
    assert client.get(CART).json()["items"][0]["unavailable_reason"] == "OUT_OF_STOCK"
    edit("PATCH", "/items/" + SKU, 6, {"quantity": 2, "selected": False})
    edit("PATCH", "/items/" + SKU, 7, {"selected": True}, 409)
    edit("DELETE", "/items/" + SKU, 7)
    assert edit("DELETE", "", 8)["version"] == 9
    assert edit("DELETE", "", 9)["version"] == 9
    client.cookies.clear()
    assert client.get(CART).status_code == 401


@pytest.mark.parametrize("paid_first", [True, False])
def test_cod_receipt_role_views_and_revenue(ctx, paid_first):
    client, db, owner, staff = ctx
    baseline = get_admin_summary(db).paid_revenue_vnd
    current = order(client)
    oid = current["id"]
    link = ADMIN + oid
    staff_url = "/api/v1/staff/orders/" + oid
    assert client.get(staff_url).status_code == 404
    current = client.patch(
        link + "/assignment", json={"staff_id": str(staff.id), "version": 1}
    ).json()
    current = change(client, change(client, current, "PREPARING"), "SHIPPING")
    confirm = link + "/cod-confirmation"
    assert client.post(confirm, json={"paid_amount": 1}).status_code == 409
    if not paid_first:
        current = change(client, current, "COMPLETED")
        assert current["payment_status"] == "PENDING"
        assert get_admin_summary(db).paid_revenue_vnd == baseline

    def collect():
        r = client.post(confirm, json={"paid_amount": current["total"]})
        assert r.status_code == 200, r.text
        return r.json()

    current = collect()
    if paid_first:
        assert not any(
            e["event_type"] == "ORDER_COD_COLLECTED"
            for e in client.get(link).json()["deliveries"]["items"]
        )
        current = change(client, current, "COMPLETED")
    assert collect()["settled_payment_id"] == current["settled_payment_id"]
    assert get_admin_summary(db).paid_revenue_vnd == baseline + current["total"]
    assert (
        client.patch(
            link + "/assignment", json={"staff_id": None, "version": current["version"]}
        ).status_code
        == 409
    )
    admin = client.get(link).json()
    assert admin["payments"][0]["paid_amount"] == current["total"] and admin["paid_at"]
    assert [e["event_type"] for e in admin["deliveries"]["items"]].count(
        "ORDER_COD_COLLECTED"
    ) == 1
    assert "SECRET" in str(admin["history"])
    personal = client.get(ORDERS + "/" + oid).json()
    assert (
        "SECRET" not in str(personal)
        and "payments" not in personal
        and "assigned_staff_id" not in personal
    )
    assert "SECRET" not in client.get(ORDERS).text
    staff_view = client.get(staff_url).json()
    assert (
        staff_view["id"] == oid
        and not {"payments", "email", "deliveries", "refunds"} & staff_view.keys()
    )
    assert "SECRET" not in str(
        list(
            db.scalars(
                select(EmailOutbox.payload).where(EmailOutbox.order_id == UUID(oid))
            )
        )
    )


def claim_voucher(client):
    release = next(
        p
        for p in client.get("/api/v1/promotions").json()
        if p["promo_code"] == "VELO10"
    )
    return client.post(f"/api/v1/promotions/{release['id']}/claim").json()


def test_return_and_voucher(ctx):
    client, db, owner, _ = ctx
    voucher = claim_voucher(client)
    sku = BIKE
    current = order(
        client,
        dict(
            body(sku),
            voucher_id=voucher["id"],
            items=[*body(sku)["items"], *body(SKU, 3)["items"]],
        ),
    )
    current = change(client, change(client, current, "PREPARING"), "SHIPPING")
    oid = current["id"]
    url = ADMIN + oid

    def stock():
        return db.get(Inventory, SKU, populate_existing=True).on_hand

    start = stock()
    for action in ("REDELIVER", "RETURN"):
        r = client.post(
            url + "/delivery-failures",
            json={
                "version": current["version"],
                "reason": "Giao thất bại",
                "action": action,
            },
        )
        assert r.status_code == 200, r.text
        current = r.json()
        assert stock() == start
    assert (
        client.post(
            url + "/transitions",
            json={"version": current["version"], "to_status": "COMPLETED"},
        ).status_code
        == 409
    )
    data = {
        "version": current["version"],
        "received": {SKU: 2},
        "sellable": {SKU: 1},
        "reason": "Đã kiểm tra",
    }
    assert (
        client.post(
            url + "/return-inspection", json=dict(data, sellable={SKU: 3})
        ).status_code
        == 422
    )
    for _ in range(2):
        result = client.post(url + "/return-inspection", json=data)
        assert result.status_code == 200, result.text
        assert result.json()["status"] == "RETURNED" and stock() == start + 1
    assert (
        db.scalar(
            select(VoucherRedemption.status).where(
                VoucherRedemption.order_id == UUID(oid)
            )
        )
        == "USED"
    )
    assert [
        e["event_type"] for e in client.get(url).json()["deliveries"]["items"]
    ].count("ORDER_DELIVERY_FAILED") == 2


@pytest.mark.parametrize(
    "outcome", ["cancel", "expire", "webhook", "unknown", "lost", "refund"]
)
def test_stripe_close_reconcile_and_refund(ctx, monkeypatch, outcome):
    client, db, owner, _ = ctx
    before = get_admin_summary(db).paid_revenue_vnd
    order_data = order(client, body(method="STRIPE"))
    oid = order_data["id"]
    sid = "cs_" + uuid4().hex
    intent = "pi_" + uuid4().hex
    calls = []
    closed = False
    metadata = {"environment": "test", "order_id": oid}

    def evidence():
        return {
            "session_id": sid,
            "intent_id": intent,
            "metadata": metadata,
            "currency": "VND",
            "amount_total": order_data["total"],
            "status": "expired" if closed else "open",
            "payment_status": "unpaid",
            "checkout_url": "https://checkout.stripe.com/test",
        }

    def create(settings, **kw):
        assert not db.in_transaction()
        metadata["payment_id"] = kw["payment_id"]
        calls.append("create")
        if outcome == "lost":
            raise stripe.StripeUncertainError("timeout")
        return evidence()

    def inspect(settings, **kw):
        assert not db.in_transaction()
        calls.append("inspect")
        if outcome == "lost":
            assert kw["intent_id"] == intent
        return evidence()

    def settle():
        return apply_verified_payment_event(
            db,
            settings=SETTINGS,
            payload=PaymentWebhookEventRequest(
                **metadata,
                version=1,
                request_id="tested",
                provider="STRIPE",
                payment_mode="TEST",
                event_created_at=datetime.now(UTC),
                provider_event_id="evt_" + sid,
                event_type="checkout.session.completed",
                object_id=sid,
                session_id=sid,
                intent_id=intent,
                amount_total=order_data["total"],
                currency="VND",
                payment_status="paid",
            ),
        )

    def expire(settings, **kw):
        nonlocal closed
        assert not db.in_transaction()
        calls.append("expire")
        closed = outcome != "unknown"
        if outcome == "webhook":
            assert settle()["status"] == "PROCESSED"
        return dict(evidence(), status="expired")

    for name, fn in (("create", create), ("inspect", inspect), ("expire", expire)):
        monkeypatch.setattr(stripe, name + "_checkout_session", fn)
    url = ORDERS + "/" + oid
    resp = client.post(url + "/checkout")
    admin_url = "/api/v1/admin/payments/" + metadata["payment_id"]
    if outcome == "lost":
        assert resp.status_code == 503
        assert client.post(url + "/checkout").status_code == 409
        assert (
            client.post(
                admin_url + "/reconcile", params={"intent_id": intent}
            ).status_code
            == 200
        )
        row = db.get(Payment, UUID(metadata["payment_id"]), populate_existing=True)
        assert (
            calls == ["create", "inspect"]
            and row.status == "PENDING"
            and row.session_id == sid
        )
        return
    assert resp.status_code == 200, resp.text
    if outcome == "refund":
        assert settle()["status"] == "PROCESSED"
        assert settle()["status"] == "DUPLICATE_IGNORED"
        assert get_admin_summary(db).paid_revenue_vnd == before + order_data["total"]
        current = client.get(ADMIN + oid).json()
        for status in ("PREPARING", "SHIPPING", "COMPLETED"):
            current = change(client, current, status)
        keys = []

        def refund(settings, **kw):
            assert not db.in_transaction()
            keys.append(kw["idempotency_key"])
            if len(keys) == 1:
                assert kw["operation"] == "create"
                raise stripe.StripeUncertainError("timeout")
            assert kw["operation"] == "inspect"
            return dict(
                kw,
                environment="test",
                currency="VND",
                refund_id="re_123",
                status="succeeded",
            )

        monkeypatch.setattr(stripe, "refund_command", refund)
        for state in ("REVIEW_REQUIRED", "REFUNDED", "REFUNDED"):
            r = client.post(admin_url + "/refund", json={"reason": "Hoàn đủ tiền"})
            assert r.status_code == 200 and r.json()["status"] == state, r.text
            if state != "REFUNDED":
                assert client.get(url).json()["payment_status"] == "SUCCEEDED"
        assert len(keys) == 2 and keys[0] == keys[1]
        assert client.get(url).json()["payment_status"] == "REFUNDED"
        return
    if outcome == "expire":
        db.get(Order, UUID(oid)).payment_deadline = datetime.now(UTC) - timedelta(
            days=30
        )
        db.commit()
        assert expire_overdue_orders(db, settings=SETTINGS, limit=1) == 1
    else:
        r = client.post(url + "/cancel", json={"reason": "Đổi ý"})
        assert r.status_code == (200 if outcome == "cancel" else 409), r.text
    assert calls == ["create", "inspect", "expire", "inspect"]
    data = client.get(url).json()
    assert (
        data["status"]
        == {
            "cancel": "CANCELLED",
            "webhook": "CONFIRMED",
            "unknown": "PENDING_PAYMENT",
            "expire": "EXPIRED",
        }[outcome]
    )
    reservation = db.get(InventoryReservation, (UUID(oid), SKU), populate_existing=True)
    assert (
        reservation.status
        == {
            "cancel": "RELEASED",
            "webhook": "CONSUMED",
            "unknown": "RESERVED",
            "expire": "RELEASED",
        }[outcome]
    )
    if outcome == "cancel":
        assert data["history"][0]["reason"] == "Đổi ý"


def test_admin_cancellation_requires_public_reason(ctx):
    client, db, owner, staff = ctx
    current = order(client)
    url = ADMIN + current["id"] + "/cancel"
    assert client.post(url, json={"reason": "  "}).status_code == 422
    assert (
        client.post(
            url, json={"reason": "Hết hàng", "internal_note": "SECRET"}
        ).status_code
        == 200
    )
    response = client.get(ORDERS + "/" + current["id"])
    assert (
        "SECRET" not in response.text
        and response.json()["history"][0]["reason"] == "Hết hàng"
    )


def test_first_cart_write_and_last_unit_races(engine):
    # Separate database sessions contend for the same version / single new SKU.
    key = "BIN-" + uuid4().hex[:12].upper()
    with Session(engine) as db:
        owners = [customer(db).id for _ in range(2)]
        db.add(
            ProductVariant(
                id=key,
                sku=key,
                product_id=db.get(ProductVariant, SKU).product_id,
                list_price=500000,
                option_key=key,
                color="Test",
                size="M",
            )
        )
        db.flush()
        db.add(Inventory(variant_id=key, on_hand=1))
        db.commit()

    start = Barrier(2)

    def mutate(owner):
        with Session(engine) as db:
            start.wait(timeout=10)
            try:
                return (
                    CustomerCart(db, owner, 0)
                    .change(AddItem(variant_id=key, quantity=1))
                    .version
                )
            except HTTPException as exc:
                return exc.status_code

    def buy(owner):
        with Session(engine) as db:
            start.wait(timeout=10)
            try:
                create_order(
                    db,
                    directory=DIRECTORY,
                    customer=db.get(Customer, owner),
                    payload=CreateOrderRequest.model_validate(body(key)),
                    idempotency_key=key,
                )
                return 201
            except HTTPException as exc:
                return exc.status_code

    with ThreadPoolExecutor(max_workers=2) as pool:
        assert sorted(pool.map(mutate, [owners[0]] * 2)) == [1, 409]
        assert sorted(pool.map(buy, owners)) == [201, 409]
    with Session(engine) as db:
        assert db.get(Inventory, key).reserved == 1


def test_interrupted_creation_without_session_blocks_second_attempt(ctx, monkeypatch):
    client, db, owner, staff = ctx
    current = order(client, body(method="STRIPE"))
    oid = UUID(current["id"])
    p = Payment(
        transaction_code="GD-" + uuid4().hex[:9],
        order_id=oid,
        provider="STRIPE",
        environment="test",
        payment_mode="TEST",
        status="CREATING",
        expected_amount=current["total"],
        idempotency_key=uuid4().hex,
        requested_expires_at=datetime.now(UTC) + timedelta(minutes=30),
        updated_at=datetime.now(UTC) - timedelta(minutes=2),
    )
    db.add(p)
    db.commit()
    assert client.post(f"{ORDERS}/{oid}/checkout").status_code == 409
    assert db.get(Payment, p.id, populate_existing=True).status == "REVIEW_REQUIRED"

    def inspect(settings, **kwargs):
        assert not db.in_transaction()
        return {
            "session_id": kwargs["session_id"],
            "metadata": {
                "order_id": str(oid),
                "payment_id": str(p.id),
                "environment": "test",
            },
            "status": "open",
            "payment_status": "unpaid",
            "currency": "VND",
            "amount_total": current["total"],
            "checkout_url": "https://checkout.stripe.com/test",
        }

    monkeypatch.setattr(stripe, "inspect_checkout_session", inspect)
    r = client.post(
        f"/api/v1/admin/payments/{p.id}/reconcile",
        params={"session_id": "cs_recovered"},
    )
    assert (
        r.status_code == 200
        and db.get(Payment, p.id, populate_existing=True).session_id == "cs_recovered"
    )


def test_order_failure_rolls_back_cart_reservations_and_order(ctx, monkeypatch):
    from app.modules.cart.service import CustomerCart

    client, db, owner, _ = ctx
    client.post(
        CART + "/items", headers={"X-Cart-Version": "0"}, json=body()["items"][0]
    ).raise_for_status()
    before = db.get(Inventory, SKU).reserved
    actual = CustomerCart.remove_purchased

    def fail(self, ids):
        actual(self, ids)
        raise HTTPException(503, "SIMULATED_FAILURE")

    monkeypatch.setattr(CustomerCart, "remove_purchased", fail)
    result = client.post(
        ORDERS,
        json=dict(body(), cart_version=1),
        headers={"Idempotency-Key": "rollback"},
    )
    assert result.status_code == 503
    assert db.get(Inventory, SKU, populate_existing=True).reserved == before
    assert db.scalar(select(Order.id).where(Order.customer_id == owner.id)) is None
    data = client.get(CART).json()
    assert data["version"] == 1 and data["items"][0]["variant_id"] == SKU


def voucher_order(client):
    return dict(body(BIKE, method="STRIPE"), voucher_id=claim_voucher(client)["id"])


def redemption(db, oid):
    return db.scalars(
        select(VoucherRedemption)
        .where(VoucherRedemption.order_id == oid)
        .execution_options(populate_existing=True)
    ).one()


def movements(db, oid):
    return sorted(
        db.scalars(select(StockMovement.kind).where(StockMovement.order_id == oid))
    )


def test_order_replay_during_locations_outage(ctx):
    client, db, _, _ = ctx
    payload = dict(voucher_order(client), cart_version=1)

    def add(version):
        response = client.post(
            CART + "/items",
            json=payload["items"][0],
            headers={"X-Cart-Version": str(version)},
        )
        assert response.status_code == 200
        return response.json()

    add(0)
    oid = UUID(order(client, payload, "repeat")["id"])
    cart = add(2)
    held = redemption(db, oid).held_at
    reserved = db.get(Inventory, BIKE).reserved
    calls = []
    db.commit()

    def unavailable(settings):
        calls.append(True)
        assert not db.in_transaction()
        raise HTTPException(503, "Location service unavailable")

    client.app.state.locations_cache.get = unavailable
    assert order(client, payload, "repeat")["id"] == str(oid)
    conflict = client.post(
        ORDERS,
        json=dict(payload, payment_method="COD"),
        headers={"Idempotency-Key": "repeat"},
    )
    assert conflict.status_code == 409 and not calls
    assert (
        client.post(ORDERS, json=body(), headers={"Idempotency-Key": "new"}).status_code
        == 503
    )
    assert calls == [True]
    assert client.get(CART).json() == cart
    assert db.get(Inventory, BIKE, populate_existing=True).reserved == reserved
    assert movements(db, oid) == ["RESERVE"]
    assert redemption(db, oid).held_at == held
    assert redemption(db, oid).status == "HELD"


def test_order_rechecks_key_after_directory_lookup(ctx):
    client, db, owner, _ = ctx
    payload = CreateOrderRequest(**body())
    created = []

    def lookup(settings):
        assert not db.in_transaction()
        # Simulate another writer finishing between the first read and row lock.
        other = create_order(
            db,
            customer=owner,
            payload=payload,
            directory=DIRECTORY,
            idempotency_key="race",
        )
        created.append(other.id)
        return DIRECTORY

    client.app.state.locations_cache.get = lookup
    oid = UUID(order(client, body(), "race")["id"])
    assert created == [oid]
    assert movements(db, oid) == ["RESERVE"]


def attempt(db, current, *, uncertain=False):
    payment = Payment(
        transaction_code="GD-" + uuid4().hex[:9],
        order_id=UUID(current["id"]),
        environment="test",
        status="REVIEW_REQUIRED" if uncertain else "PENDING",
        review_required=uncertain,
        session_id=None if uncertain else "cs_" + uuid4().hex,
        intent_id=None if uncertain else "pi_" + uuid4().hex,
        expected_amount=current["total"],
        idempotency_key=uuid4().hex,
        requested_expires_at=datetime.now(UTC) + timedelta(minutes=35),
    )
    db.add(payment)
    db.commit()
    return payment


def test_expiry_past_unresolved_first_page(ctx, monkeypatch):
    client, db, _, _ = ctx
    inv = db.get(Inventory, SKU)
    inv.on_hand += 50
    before = inv.reserved
    db.commit()
    deadline = datetime.now(UTC) - timedelta(days=30)
    blocked = []
    for _ in range(50):
        payment = attempt(db, order(client, body(method="STRIPE")), uncertain=True)
        db.get(Order, payment.order_id).payment_deadline = deadline
        blocked.append(payment.order_id)
    oid = UUID(order(client, voucher_order(client))["id"])
    db.get(Order, oid).payment_deadline = deadline + timedelta(seconds=1)
    db.commit()

    def uncertain(settings, **kwargs):
        assert not db.in_transaction()
        raise stripe.StripeUncertainError("cannot verify creation")

    monkeypatch.setattr(stripe, "inspect_checkout_session", uncertain)
    assert expire_overdue_orders(db, settings=SETTINGS, limit=50) == 1
    released = redemption(db, oid).released_at
    assert expire_overdue_orders(db, settings=SETTINGS, limit=50) == 0
    assert db.get(Order, oid, populate_existing=True).status == "EXPIRED"
    assert movements(db, oid) == ["RELEASE", "RESERVE"]
    assert redemption(db, oid).status == "RELEASED"
    assert released and redemption(db, oid).released_at == released
    assert db.get(Inventory, SKU, populate_existing=True).reserved == before + 50
    assert (
        list(
            db.scalars(
                select(InventoryReservation.status).where(
                    InventoryReservation.order_id.in_(blocked)
                )
            )
        )
        == ["RESERVED"] * 50
    )
    assert (
        list(db.scalars(select(Order.status).where(Order.id.in_(blocked))))
        == ["PENDING_PAYMENT"] * 50
    )


def stripe_event(db, payment, kind, *, paid=False, **changes):
    data = {
        "version": 1,
        "request_id": "fixture",
        "provider": "STRIPE",
        "environment": "test",
        "payment_mode": "TEST",
        "provider_event_id": "evt_" + uuid4().hex,
        "event_created_at": datetime.now(UTC),
        "event_type": "checkout.session." + kind,
        "order_id": payment.order_id,
        "payment_id": payment.id,
        "session_id": payment.session_id,
        "object_id": payment.session_id,
        "intent_id": payment.intent_id,
        "amount_total": payment.expected_amount,
        "currency": "VND",
        "payment_status": "paid" if paid else "unpaid",
    }
    return apply_verified_payment_event(
        db, settings=SETTINGS, payload=PaymentWebhookEventRequest(**(data | changes))
    )["status"]


def session_info(payment, *, paid):
    return {
        "session_id": payment.session_id,
        "intent_id": payment.intent_id,
        "metadata": {
            "environment": "test",
            "order_id": str(payment.order_id),
            "payment_id": str(payment.id),
        },
        "status": "complete",
        "payment_status": "paid" if paid else "unpaid",
        "currency": "VND",
        "amount_total": payment.expected_amount,
    }


@pytest.mark.parametrize("webhook_first", [True, False])
def test_settlement_time_and_late_async_failure(ctx, monkeypatch, webhook_first):
    client, db, _, _ = ctx
    revenue = get_admin_summary(db).paid_revenue_vnd
    payment = attempt(db, order(client, voucher_order(client)))
    oid = payment.order_id
    event_at = datetime.now(UTC) - timedelta(days=1)
    event_id = "evt_" + uuid4().hex
    monkeypatch.setattr(
        stripe,
        "inspect_checkout_session",
        lambda *a, **kw: session_info(payment, paid=True),
    )

    def webhook():
        return stripe_event(
            db,
            payment,
            "completed",
            paid=True,
            event_created_at=event_at,
            provider_event_id=event_id,
        )

    if webhook_first:
        assert webhook() == "PROCESSED"
    reconcile_payment(db, settings=SETTINGS, admin=None, payment_id=payment.id)
    used = redemption(db, oid).used_at
    if not webhook_first:
        assert (
            stripe_event(
                db,
                payment,
                "completed",
                paid=True,
                intent_id="pi_wrong",
                event_created_at=event_at,
            )
            == "REVIEW_REQUIRED"
        )
        assert db.get(Order, oid, populate_existing=True).paid_at != event_at
        assert webhook() == "PROCESSED"
    assert webhook() == "DUPLICATE_IGNORED"
    stripe_event(db, payment, "async_payment_succeeded", paid=True)
    stripe_event(db, payment, "async_payment_failed")
    db.expire_all()
    current = db.get(Order, oid)
    assert current.settled_payment_id == payment.id and current.status == "CONFIRMED"
    assert payment.status == "SUCCEEDED" and not payment.review_required
    assert current.paid_at == payment.paid_at == event_at
    assert get_admin_summary(db).paid_revenue_vnd == revenue + current.total_amount
    assert movements(db, oid) == ["CONSUME", "RESERVE"]
    assert redemption(db, oid).status == "USED"
    assert used and redemption(db, oid).used_at == used
    assert db.scalars(
        select(EmailOutbox).where(
            EmailOutbox.order_id == oid,
            EmailOutbox.event_type == "ORDER_PAYMENT_SUCCEEDED",
        )
    ).one()


@pytest.mark.parametrize("action", ["retry", "expire", "cancel"])
def test_async_failure_final(ctx, monkeypatch, action):
    client, db, _, _ = ctx
    payment = attempt(db, order(client, voucher_order(client)))
    oid = payment.order_id
    url = f"{ORDERS}/{oid}"
    assert stripe_event(db, payment, "completed") == "PROCESSED"
    assert payment.status == "PROCESSING"
    event_id = "evt_" + uuid4().hex
    assert (
        stripe_event(db, payment, "async_payment_failed", provider_event_id=event_id)
        == "PROCESSED"
    )
    assert (
        stripe_event(db, payment, "async_payment_failed", provider_event_id=event_id)
        == "DUPLICATE_IGNORED"
    )
    assert payment.status == "FAILED" and not payment.review_required
    assert redemption(db, oid).status == "HELD"
    monkeypatch.setattr(
        stripe,
        "inspect_checkout_session",
        lambda *a, **kw: session_info(payment, paid=False),
    )
    reconcile_payment(db, settings=SETTINGS, admin=None, payment_id=payment.id)
    assert payment.status == "FAILED"
    dto = client.get(url).json()
    assert dto["checkout_eligible"] and dto["cancel_eligible"]
    if action == "retry":

        def create(settings, **kwargs):
            info = session_info(payment, paid=False)
            info["metadata"]["payment_id"] = kwargs["payment_id"]
            return dict(
                info,
                session_id="cs_retry",
                intent_id=None,
                status="open",
                checkout_url="https://checkout.stripe.com/retry",
            )

        monkeypatch.setattr(stripe, "create_checkout_session", create)
        response = client.post(url + "/checkout")
        assert (
            response.status_code == 200 and response.json()["session_id"] == "cs_retry"
        )
        assert movements(db, oid) == ["RESERVE"]
        return
    if action == "expire":
        db.get(Order, oid).payment_deadline = datetime.now(UTC) - timedelta(days=30)
        db.commit()
        assert expire_overdue_orders(db, settings=SETTINGS) == 1
        assert expire_overdue_orders(db, settings=SETTINGS) == 0
    else:
        assert client.post(url + "/cancel").status_code == 200
    assert movements(db, oid) == ["RELEASE", "RESERVE"]
    assert redemption(db, oid).status == "RELEASED"


@pytest.mark.parametrize(
    "bad",
    [
        {"amount_total": None},
        {"currency": "USD"},
        {"payment_id": None},
        {"intent_id": None},
        {"session_id": "cs_other", "object_id": "cs_other"},
        {"order_id": uuid4()},
        {"intent_id": "pi_wrong"},
        {"payment_status": "paid"},
    ],
)
def test_async_failure_missing_proof_holds_stock(ctx, monkeypatch, bad):
    client, db, _, _ = ctx
    payment = attempt(db, order(client, voucher_order(client)))
    oid = payment.order_id
    assert stripe_event(db, payment, "completed") == "PROCESSED"
    assert stripe_event(db, payment, "async_payment_failed", **bad) == "REVIEW_REQUIRED"
    assert payment.status == "REVIEW_REQUIRED" and payment.review_required
    monkeypatch.setattr(
        stripe,
        "inspect_checkout_session",
        lambda *a, **kw: session_info(payment, paid=False),
    )
    db.get(Order, oid).payment_deadline = datetime.now(UTC) - timedelta(days=30)
    db.commit()
    assert expire_overdue_orders(db, settings=SETTINGS) == 0
    assert client.post(f"{ORDERS}/{oid}/cancel").status_code == 409
    db.refresh(payment)
    assert payment.status == "REVIEW_REQUIRED" and payment.review_required
    assert movements(db, oid) == ["RESERVE"]
    assert redemption(db, oid).status == "HELD"


def test_failed_session_without_final_evidence_stays_blocked(ctx):
    client, db, _, _ = ctx
    payment = attempt(db, order(client, body(method="STRIPE")))
    payment.status = "FAILED"
    db.commit()
    url = f"{ORDERS}/{payment.order_id}"
    dto = client.get(url).json()
    assert dto["payment_status"] == "REVIEW_REQUIRED"
    assert not dto["checkout_eligible"] and not dto["cancel_eligible"]
    assert client.post(url + "/checkout").status_code == 409
    db.get(Order, payment.order_id).payment_deadline = datetime.now(UTC) - timedelta(
        days=30
    )
    db.commit()
    assert expire_overdue_orders(db) == 0
    assert movements(db, payment.order_id) == ["RESERVE"]


@pytest.mark.parametrize("action", ["checkout", "cancel", "expire"])
def test_reconcile_paid_after_async_failure(ctx, monkeypatch, action):
    client, db, _, _ = ctx
    revenue = get_admin_summary(db).paid_revenue_vnd
    payment = attempt(db, order(client, voucher_order(client)))
    oid = payment.order_id
    url = f"{ORDERS}/{oid}"
    reconcile = f"/api/v1/admin/payments/{payment.id}/reconcile"
    failed_id = "evt_" + uuid4().hex
    assert stripe_event(db, payment, "completed") == "PROCESSED"
    assert (
        stripe_event(db, payment, "async_payment_failed", provider_event_id=failed_id)
        == "PROCESSED"
    )
    assert payment.status == "FAILED"
    info = session_info(payment, paid=True)

    def inspect(settings, **kwargs):
        assert not db.in_transaction()
        assert kwargs["session_id"] == info["session_id"]
        return info

    monkeypatch.setattr(stripe, "inspect_checkout_session", inspect)
    result = client.post(reconcile)
    assert result.status_code == 200
    dto = client.get(url).json()

    if action == "expire":
        db.get(Order, oid).payment_deadline = datetime.now(UTC) - timedelta(days=30)
        db.commit()
        assert expire_overdue_orders(db, settings=SETTINGS) == 0
    else:

        def reject_checkout(*args, **kwargs):
            pytest.fail("must not create another Stripe session during review")

        monkeypatch.setattr(stripe, "create_checkout_session", reject_checkout)
        assert client.post(f"{url}/{action}").status_code == 409

    assert result.json()["status"] == dto["payment_status"] == "REVIEW_REQUIRED"
    assert not dto["checkout_eligible"] and not dto["cancel_eligible"]
    assert client.post(reconcile).json()["status"] == "REVIEW_REQUIRED"
    assert (
        stripe_event(db, payment, "async_payment_failed", provider_event_id=failed_id)
        == "DUPLICATE_IGNORED"
    )
    paid_id = "evt_" + uuid4().hex
    assert (
        stripe_event(
            db, payment, "async_payment_succeeded", paid=True, provider_event_id=paid_id
        )
        == "REVIEW_REQUIRED"
    )
    assert (
        stripe_event(
            db, payment, "async_payment_succeeded", paid=True, provider_event_id=paid_id
        )
        == "DUPLICATE_IGNORED"
    )
    # A later stale snapshot or a new delivery of the failure must not clear the conflict.
    info["payment_status"] = "unpaid"
    assert client.post(reconcile).json()["status"] == "REVIEW_REQUIRED"
    assert stripe_event(db, payment, "async_payment_failed") == "REVIEW_REQUIRED"
    db.expire_all()
    current = db.get(Order, oid)
    assert current.status == "PENDING_PAYMENT" and current.settled_payment_id is None
    assert current.paid_at is None
    assert db.scalars(select(Payment).where(Payment.order_id == oid)).one() is payment
    assert payment.status == "REVIEW_REQUIRED" and payment.review_required
    evidence = db.scalars(
        select(PaymentEvent).where(
            PaymentEvent.payment_id == payment.id,
            PaymentEvent.provider_event_id == f"reconcile:{payment.id}:complete:paid",
        )
    ).one()
    assert evidence.status == "REVIEW_REQUIRED"
    assert payment.review_reason and evidence.error_code == payment.review_reason
    assert evidence.payload["payment_status"] == "paid"
    assert evidence.payload["session_id"] == payment.session_id
    assert evidence.payload["intent_id"] == payment.intent_id
    assert evidence.payload["amount_total"] == current.total_amount
    assert db.get(InventoryReservation, (oid, BIKE)).status == "RESERVED"
    assert movements(db, oid) == ["RESERVE"]
    assert redemption(db, oid).status == "HELD"
    assert get_admin_summary(db).paid_revenue_vnd == revenue
    assert (
        db.scalar(
            select(EmailOutbox.id).where(
                EmailOutbox.order_id == oid,
                EmailOutbox.event_type == "ORDER_PAYMENT_SUCCEEDED",
            )
        )
        is None
    )


def test_reconcile_paid_after_async_failure_during_retry(ctx, monkeypatch):
    client, db, _, _ = ctx
    order_data = order(client, voucher_order(client))
    payment = attempt(db, order_data)
    assert stripe_event(db, payment, "completed") == "PROCESSED"
    assert stripe_event(db, payment, "async_payment_failed") == "PROCESSED"
    info = session_info(payment, paid=True)

    def inspect(settings, **kwargs):
        # Simulate a retry committed while the original attempt is being inspected.
        assert not db.in_transaction()
        attempt(db, order_data)
        return info

    monkeypatch.setattr(stripe, "inspect_checkout_session", inspect)
    result = client.post(f"/api/v1/admin/payments/{payment.id}/reconcile")
    assert result.status_code == 200 and result.json()["status"] == "REVIEW_REQUIRED"
    db.refresh(payment)
    assert payment.review_required and payment.review_reason
    url = f"{ORDERS}/{payment.order_id}"
    dto = client.get(url).json()
    assert dto["payment_status"] == "REVIEW_REQUIRED"
    assert not dto["checkout_eligible"] and not dto["cancel_eligible"]
    assert client.post(url + "/checkout").status_code == 409
    assert movements(db, payment.order_id) == ["RESERVE"]
    assert redemption(db, payment.order_id).status == "HELD"
