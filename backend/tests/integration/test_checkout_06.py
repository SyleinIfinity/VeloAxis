"""Customer profile, order history and checkout with real customer sessions."""

from datetime import UTC, datetime, timedelta
from uuid import UUID, uuid4

import pytest
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.modules.auth import repository as auth_repo
from app.modules.orders import customer_router
from app.modules.orders.models import Order
from app.modules.users.models import Customer, CustomerAddress
from tests.integration.test_accounts_03 import DIRECTORY, _address
from tests.integration.test_accounts_03 import env as env


def test_profile_keeps_existing_email_and_allows_first_verification(env, mailbox):
    client = env.client("buyer")
    me = "/api/v1/me"
    original = client.get(me).json()
    for value in (None, "", "  ", "another@example.test"):
        result = client.patch(me, json={"email": value, "full_name": "Ghi sai"})
        assert result.status_code == 409 and result.json()["code"] == "EMAIL_READ_ONLY"
    assert client.get(me).json() == original
    echoed = client.patch(
        me, json={"email": original["email"].upper(), "full_name": "Khách hàng"}
    )
    assert (
        echoed.json()["email_verified"] and echoed.json()["full_name"] == "Khách hàng"
    )

    with Session(env.engine) as db:
        buyer = db.get(Customer, env.ids["buyer"])
        buyer.email = buyer.email_verified_at = None
        db.commit()
    assert client.patch(me, json={"email": "bad"}).status_code == 422
    taken = f"other_{env.tag}@example.test"
    assert client.patch(me, json={"email": taken}).status_code == 409
    email = f"new_{env.tag}@example.test"
    added = client.patch(me, json={"email": f" {email.upper()} "})
    assert added.json()["email"] == email and not added.json()["email_verified"]
    assert client.post(me + "/email/verification").status_code == 200
    assert client.patch(me, json={"email": original["email"]}).status_code == 409
    verified = client.post(
        me + "/email/verify", json={"otp_code": mailbox[email]["otp_code"]}
    )
    assert verified.json()["email_verified"] and verified.json()["email"] == email


def test_history_is_customer_scoped_searchable_and_paginated(env):
    now = datetime.now(UTC)
    states = [
        "CANCELLED",
        "EXPIRED",
        "RETURNED",
        "SHIPPING",
        "COMPLETED",
        "CANCELLED",
        "EXPIRED",
        "RETURNED",
        "CANCELLED",
    ]
    with Session(env.engine) as db:
        for i, state in enumerate([*states, "RETURNED"]):
            db.add(
                Order(
                    customer_id=env.ids["buyer" if i < len(states) else "other"],
                    status=state,
                    customer_name=f"Khách {i}",
                    customer_phone="0905555555",
                    customer_email="buyer@example.test",
                    shipping_address={},
                    payment_deadline=now + timedelta(hours=1),
                    subtotal_amount=100000,
                    total_amount=100000,
                    idempotency_key=uuid4().hex,
                    request_hash=uuid4().hex,
                    created_at=now + timedelta(minutes=i),
                )
            )
        db.commit()
    client = env.client("buyer")
    path = "/api/v1/orders"
    group = path + "?status_group=history&page_size=5"
    first = client.get(group).json()
    second = client.get(group + "&page=2").json()
    assert first["total"] == second["total"] == 7
    assert len(first["items"]) == 5 and len(second["items"]) == 2
    rows = first["items"] + second["items"]
    assert [r["status"] for r in rows] == [
        s for s in reversed(states) if s not in ("SHIPPING", "COMPLETED")
    ]
    assert len({r["id"] for r in rows}) == 7
    assert client.get(group + "&q=" + rows[-1]["number"]).json()["items"] == [rows[-1]]
    assert client.get(path).json()["total"] == 9
    assert client.get(path + "?status=COMPLETED").json()["total"] == 1
    assert client.get(path + "?status=CANCELLED").json()["total"] == 3
    assert client.get(group + "&status=SHIPPING").status_code == 422
    assert client.get(path + "?status_group=all").status_code == 422


QUOTE = "/api/v1/checkout/quote"
ORDERS = "/api/v1/orders"
OWNER = "X-Expected-Customer-Id"


def saved_checkout(env, monkeypatch):
    buyer = env.client("buyer")
    buyer.headers[OWNER] = str(env.ids["buyer"])
    monkeypatch.setattr(customer_router, "get_locations", lambda _: DIRECTORY)
    saved = buyer.post("/api/v1/me/addresses", json=_address("0901234567")).json()
    payload = {
        "items": [{"variant_id": "ZFL-SP-BLK-650", "quantity": 1}],
        "address_id": saved["id"],
    }
    quote = buyer.post(QUOTE, json=payload)
    assert quote.status_code == 200
    return buyer, payload, quote.json()["address_version"]


def test_checkout_owner_version_and_replay(env, monkeypatch):
    buyer, data, version = saved_checkout(env, monkeypatch)
    headers = {"Idempotency-Key": uuid4().hex}
    endpoint = "/api/v1/me/addresses/" + data["address_id"]
    changed = _address("0901234567") | {"recipient_name": "Người mới"}
    other = env.client("other")
    other.headers[OWNER] = str(env.ids["buyer"])
    missing = env.client("buyer")
    for endpoint_url in (QUOTE, ORDERS):
        assert missing.post(endpoint_url, json=data, headers=headers).status_code == 422
        err = other.post(endpoint_url, json=data, headers=headers)
        assert err.status_code == 409 and err.json()["code"] == "CUSTOMER_CHANGED"
    assert buyer.put(endpoint, json=changed).status_code == 200
    for guard in ({}, {"address_version": version}):
        stale = buyer.post(ORDERS, json=data | guard, headers=headers)
        assert stale.status_code == 409 and stale.json()["code"] == "ADDRESS_CHANGED"
    with Session(env.engine) as db:
        assert (
            db.scalar(select(Order.id).where(Order.customer_id == env.ids["buyer"]))
            is None
        )
    fresh = buyer.post(QUOTE, json=data).json()["address_version"]
    assert fresh != version
    confirmed = data | {"address_version": fresh, "payment_method": "COD"}
    placed = buyer.post(ORDERS, json=confirmed, headers=headers)
    assert placed.status_code == 201
    assert placed.json()["recipient"]["full_name"] == "Người mới"
    assert buyer.delete(endpoint).status_code == 204
    again = buyer.post(ORDERS, json=confirmed, headers=headers)
    assert again.json()["id"] == placed.json()["id"]
    deleted = buyer.post(
        ORDERS, json=confirmed, headers={"Idempotency-Key": uuid4().hex}
    )
    assert deleted.status_code == 409 and deleted.json()["code"] == "ADDRESS_CHANGED"
    assert buyer.post(f"{ORDERS}/{placed.json()['id']}/cancel").status_code == 200


def test_saved_address_version_tracks_profile_fallback_and_preserves_cart(
    env, monkeypatch
):
    buyer, data, _ = saved_checkout(env, monkeypatch)
    assert buyer.patch("/api/v1/me", json={"phone": "0901123456"}).status_code == 200
    address = "/api/v1/me/addresses/" + data["address_id"]
    assert buyer.put(address, json=_address(None)).status_code == 200
    cart = "/api/v1/me/cart"
    added = buyer.post(
        cart + "/items", headers={"X-Cart-Version": "0"}, json=data["items"][0]
    )
    assert added.status_code == 200
    before = buyer.get(cart).json()
    data["cart_version"] = before["version"]
    version = buyer.post(QUOTE, json=data).json()["address_version"]
    assert buyer.patch("/api/v1/me", json={"phone": "0902234567"}).status_code == 200
    result = buyer.post(
        ORDERS,
        json=data | {"address_version": version, "payment_method": "COD"},
        headers={"Idempotency-Key": uuid4().hex},
    )
    assert result.status_code == 409 and result.json()["code"] == "ADDRESS_CHANGED"
    assert buyer.get(cart).json() == before
    assert buyer.get(ORDERS).json()["total"] == 0
    assert buyer.post(QUOTE, json=data).json()["address_version"] != version


@pytest.mark.parametrize(
    "change", ["recipient", "session", "quote_session", "suspended"]
)
def test_checkout_revalidates_after_directory_call(env, monkeypatch, change):
    buyer, data, version = saved_checkout(env, monkeypatch)

    def concurrent_edit(_):
        with Session(env.engine) as db:
            if change in ("session", "quote_session"):
                auth_repo.revoke_customer_sessions(db, env.ids["buyer"])
            elif change == "suspended":
                db.get(Customer, env.ids["buyer"]).status = "SUSPENDED"
            else:
                db.get(
                    CustomerAddress, UUID(data["address_id"])
                ).recipient_phone = "0903333333"
            db.commit()
        return DIRECTORY

    monkeypatch.setattr(customer_router, "get_locations", concurrent_edit)
    if change == "quote_session":
        assert buyer.post(QUOTE, json=data).status_code == 401
        return
    result = buyer.post(
        ORDERS,
        json=data | {"address_version": version, "payment_method": "COD"},
        headers={"Idempotency-Key": uuid4().hex},
    )
    assert (
        result.status_code
        == {"session": 401, "recipient": 409, "suspended": 403}[change]
    ), result.text
    with Session(env.engine) as db:
        assert (
            db.scalar(select(Order.id).where(Order.customer_id == env.ids["buyer"]))
            is None
        )
