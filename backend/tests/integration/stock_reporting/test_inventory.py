from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime, timedelta
from threading import Barrier
from uuid import UUID, uuid4

import pytest
from fastapi import HTTPException
from fastapi.testclient import TestClient
from sqlalchemy import Engine, func, select
from sqlalchemy.orm import Session

from app.core.codes import format_order_code
from app.integrations.locations import Province, Ward
from app.modules.auth.dependencies import get_current_internal
from app.modules.checkout.schemas import CreateOrderRequest
from app.modules.checkout.service import create_order
from app.modules.inventory import service
from app.modules.inventory.models import Inventory, InventoryReservation, StockMovement
from app.modules.inventory.schemas import StockAdjustmentRequest
from app.modules.orders.models import Order
from app.modules.users.models import Customer, InternalAccount

from .factories import order_for, variant

STOCK = "/api/v1/staff/inventory"
MOVEMENTS = "/api/v1/admin/inventory/movements"


def test_scoped_holds_and_search(
    client: TestClient, db: Session, admin: InternalAccount, staff: InternalAccount
) -> None:
    item = variant(db, admin)
    one, two = order_for(db, item, 2), order_for(db, item)
    one.assigned_staff_id = staff.id
    now = datetime.now(UTC)
    for order, qty in [(one, 2), (two, 1)]:
        service.reserve(db, order, item, qty, order.payment_deadline, now)
        service.reserve(db, order, item, qty, order.payment_deadline, now)

    params = {"q": item.sku.lower(), "stock_status": "LOW_STOCK", "threshold": 2}
    result = client.get(
        STOCK, params=params, headers={"Origin": "http://localhost:5180"}
    )
    assert result.status_code == 200, result.text
    assert result.headers["x-total-count"] == "1"
    assert result.headers["access-control-allow-origin"] == "http://localhost:5180"
    assert "X-Total-Count" in result.headers["access-control-expose-headers"]
    (row,) = result.json()
    assert (row["reserved"], row["available"]) == (3, 2)
    assert client.get(STOCK, params={**params, "threshold": 1}).json() == []
    assert client.get(STOCK, params={**params, "page": 2}).json() == []
    assert client.get(STOCK, params={"q": "%_"}).json() == []
    assert client.get(STOCK, params={"page_size": 101}).status_code == 422
    path = f"{STOCK}/{item.id}/reservations"
    held = client.get(path, params={"page_size": 1}).json()
    assert held["total"] == 2 and len(held["items"]) == 1
    client.app.dependency_overrides[get_current_internal] = lambda: staff
    held = client.get(path).json()
    assert held["total"] == 1
    (reservation,) = held["items"]
    assert reservation["quantity"] == 2
    assert reservation["order_code"] == format_order_code(one.order_number)
    assert "customer_email" not in reservation
    assert client.get(MOVEMENTS).status_code == 403
    body = {"delta_on_hand": 1, "reason": "Nhập thêm", "idempotency_key": "staff-key"}
    assert (
        client.post(
            f"/api/v1/admin/variants/{item.id}/stock-adjustments", json=body
        ).status_code
        == 403
    )

    service.finish(db, one, now, consume=False)
    service.finish(db, one, now, consume=False)
    assert client.get(path).json()["items"] == []
    assert service.available_by_variant(db, [item.id]) == {item.id: 4}
    with pytest.raises(HTTPException, match="INVALID_RESERVATION"):
        service.finish(db, one, now, consume=True)


def test_adjustment_guard_and_filtered_history(
    client: TestClient,
    db: Session,
    admin: InternalAccount,
) -> None:
    item = variant(db, admin, 3)
    order = order_for(db, item, 2)
    now = datetime.now(UTC)
    service.reserve(db, order, item, 2, order.payment_deadline, now)
    path = f"/api/v1/admin/variants/{item.id}/stock-adjustments"
    data = {
        "delta_on_hand": -1,
        "reason": "Vỡ hộp",
        "idempotency_key": "a" * 120,
        "expected_version": 2,
    }
    assert client.post(path, json={**data, "expected_version": 1}).status_code == 409
    assert client.post(path, json={**data, "delta_on_hand": -2}).status_code == 409
    first = client.post(path, json=data)
    assert first.status_code == 200, first.text
    assert first.json()["on_hand"] == 2
    assert client.post(path, json=data).json() == first.json()
    assert client.post(path, json={**data, "reason": "Nhập khác"}).status_code == 409
    empty = client.get(
        STOCK, params={"stock_status": "OUT_OF_STOCK", "q": item.sku}
    ).json()
    assert len(empty) == 1 and empty[0]["available"] == 0
    code = first.json()["movement_code"]
    assert code.startswith("BDK-")
    query = {
        "sku": item.sku.lower(),
        "kind": "ADJUST",
        "movement_code": code.lower(),
        "from": now.isoformat(),
        "to": (now + timedelta(minutes=1)).isoformat(),
    }
    result = client.get(MOVEMENTS, params=query)
    assert result.status_code == 200, result.text
    (changed,) = result.json()["items"]
    assert (
        changed["delta_on_hand"] == -1
        and changed["employee_code"] == admin.employee_code
    )
    assert changed["reason"] == data["reason"] and changed["movement_code"] == code
    assert (
        client.get(
            MOVEMENTS, params={"to": changed["created_at"], "movement_code": code}
        ).json()["total"]
        == 0
    )
    assert (
        client.get(MOVEMENTS, params={**query, "to": query["from"]}).status_code == 422
    )
    service.finish(db, order, now, consume=True, actor_id=admin.id)
    rows = client.get(
        MOVEMENTS, params={"order_code": format_order_code(order.order_number)}
    ).json()
    assert rows["total"] == 2
    assert [(r["kind"], r["delta_reserved"]) for r in rows["items"]] == [
        ("CONSUME", -2),
        ("RESERVE", 2),
    ]


def test_concurrent_last_unit_and_same_adjustment(engine: Engine) -> None:
    with Session(engine) as db:
        admin = db.scalar(
            select(InternalAccount).where(InternalAccount.role_code == "ADMIN")
        )
        assert admin
        item = variant(db, admin, 1)
        sku, admin_id = item.id, admin.id
        customers = [
            Customer(
                customer_code="KH-" + uuid4().hex[:12],
                email=f"{uuid4().hex}@example.invalid",
                email_verified_at=datetime.now(UTC),
            )
            for _ in range(2)
        ]
        db.add_all(customers)
        db.flush()
        customer_ids = [customer.id for customer in customers]
        db.commit()

    ready = Barrier(2, timeout=10)
    directory = [
        Province(code="48", name="Đà Nẵng", wards=[Ward(code="20227", name="Hải Châu")])
    ]

    def hold(customer_id: UUID) -> str:
        with Session(engine) as session:
            customer = session.get(Customer, customer_id)
            payload = CreateOrderRequest.model_validate(
                {
                    "items": [{"variant_id": sku, "quantity": 1}],
                    "recipient": {"full_name": "Khách kiểm thử", "phone": "0900000000"},
                    "shipping_address": {
                        "street_address": "Địa chỉ thử nghiệm",
                        "province_code": "48",
                        "province_name": "Đà Nẵng",
                        "ward_code": "20227",
                        "ward_name": "Hải Châu",
                    },
                    "payment_method": "COD",
                }
            )
            stale = session.get(Inventory, sku)
            assert stale and not stale.reserved
            ready.wait()
            try:
                create_order(
                    session,
                    customer=customer,
                    payload=payload,
                    directory=directory,
                    idempotency_key=uuid4().hex,
                )
                return "RESERVED"
            except HTTPException as exc:
                session.rollback()
                assert exc.status_code == 409
                return exc.detail["code"]

    def adjust(_: int) -> str:
        with Session(engine) as session:
            actor = session.get(InternalAccount, admin_id)
            ready.wait()
            return service.adjust_stock(
                session,
                sku,
                StockAdjustmentRequest(
                    delta_on_hand=2,
                    reason="Kiểm nhận thêm",
                    idempotency_key="adjust-one",
                    expected_version=2,
                ),
                actor,
            ).movement_code

    with ThreadPoolExecutor(max_workers=2) as workers:
        assert sorted(workers.map(hold, customer_ids)) == ["OUT_OF_STOCK", "RESERVED"]
        codes = list(workers.map(adjust, range(2)))
        assert codes[0] == codes[1]
    with Session(engine) as db:
        inv = db.get(Inventory, sku)
        assert (
            db.scalar(
                select(func.count(Order.id)).where(Order.customer_id.in_(customer_ids))
            )
            == 1
        )
        assert (inv.on_hand, inv.reserved, inv.version) == (3, 1, 3)
        assert (
            db.scalar(
                select(func.count())
                .select_from(InventoryReservation)
                .where(InventoryReservation.variant_id == sku)
            )
            == 1
        )
        assert (
            db.scalar(
                select(func.count())
                .select_from(StockMovement)
                .where(StockMovement.variant_id == sku, StockMovement.kind == "ADJUST")
            )
            == 1
        )


def test_count_preview_confirmation_and_conflicts(
    client: TestClient,
    db: Session,
    admin: InternalAccount,
    staff: InternalAccount,
) -> None:
    item = variant(db, admin, 5)
    preview = f"{STOCK}/{item.id}/count-preview"
    confirm = f"/api/v1/admin/variants/{item.id}/stock-adjustments"
    client.app.dependency_overrides[get_current_internal] = lambda: staff
    response = client.get(preview, params={"counted_on_hand": 3})
    assert response.status_code == 200
    row = response.json()
    assert row["delta_on_hand"] == -2 and row["can_adjust"]
    assert not client.get(preview, params={"counted_on_hand": 5}).json()["can_adjust"]
    data = {
        "reason": "Chênh lệch kiểm kê",
        "idempotency_key": "count-once",
        "delta_on_hand": row["delta_on_hand"],
        "counted_on_hand": row["counted_on_hand"],
        "expected_version": row["expected_version"],
    }
    assert client.post(confirm, json=data).status_code == 403
    order = order_for(db, item, 2)
    service.reserve(db, order, item, 2, order.payment_deadline, datetime.now(UTC))
    assert not client.get(preview, params={"counted_on_hand": 1}).json()["can_adjust"]
    client.app.dependency_overrides[get_current_internal] = lambda: admin
    assert client.post(confirm, json=data).status_code == 409
    assert (
        client.post(confirm, json={**data, "expected_version": None}).status_code == 422
    )
    data.update(expected_version=2)
    assert client.post(confirm, json={**data, "delta_on_hand": -1}).status_code == 409
    ok = client.post(confirm, json=data)
    assert ok.status_code == 200
    assert ok.json()["on_hand"] == 3 and ok.json()["reserved"] == 2
    assert ok.json() == client.post(confirm, json=data).json()
    assert client.post(confirm, json={**data, "expected_version": 3}).status_code == 409


def test_partial_return_is_read_only_and_excludes_damaged(
    db: Session, admin: InternalAccount
) -> None:
    item = variant(db, admin, 6)
    order = order_for(db, item, 6)
    now = datetime.now(UTC)
    service.reserve(db, order, item, 6, order.payment_deadline, now)

    def preview(received: int, damaged: int, previous: int):
        return service.preview_return(
            db,
            order_id=order.id,
            variant_id=item.id,
            received=received,
            damaged=damaged,
            previously_received=previous,
        )

    with pytest.raises(HTTPException, match="chưa được xuất"):
        preview(1, 0, 0)
    service.finish(db, order, now, consume=True)
    result = preview(4, 1, 0)
    assert (result.sellable, result.damaged, result.outstanding) == (3, 1, 2)
    assert preview(2, 2, 4).sellable == 0
    with pytest.raises(HTTPException, match="vượt"):
        preview(3, 1, 4)
    with pytest.raises(HTTPException, match="không hợp lệ"):
        preview(1, 2, 0)
    assert service.available_by_variant(db, [item.id]) == {item.id: 0}


def test_stock_helpers_rollback_and_unknown_availability(
    db: Session, admin: InternalAccount
) -> None:
    item = variant(db, admin, 3)
    empty = variant(db, admin, 0)
    order = order_for(db, item, 3)
    keys = [item.id, empty.id, "unknown"]
    assert service.in_stock_by_variant(db, keys) == {item.id: True, empty.id: False}
    now = datetime.now(UTC)
    with pytest.raises(RuntimeError, match="caller rollback"), db.begin_nested():
        service.reserve(db, order, item, 3, order.payment_deadline, now)
        assert not service.in_stock_by_variant(db, keys)[item.id]
        service.finish(db, order, now, consume=True)
        assert db.get(Inventory, item.id).on_hand == 0
        raise RuntimeError("caller rollback")
    assert db.get(InventoryReservation, (order.id, item.id)) is None
    assert service.available_by_variant(db, keys) == {item.id: 3, empty.id: 0}
    assert (
        db.scalar(
            select(func.count(StockMovement.id)).where(
                StockMovement.order_id == order.id
            )
        )
        == 0
    )


def test_office_sessions_required(client: TestClient) -> None:
    client.app.dependency_overrides.pop(get_current_internal)
    for path in (
        STOCK,
        f"{STOCK}/fixture/count-preview?counted_on_hand=2",
        f"{STOCK}/fixture/reservations",
        MOVEMENTS,
        "/api/v1/admin/reports/summary",
        "/api/v1/admin/reports/export",
    ):
        assert client.get(path).status_code == 401
