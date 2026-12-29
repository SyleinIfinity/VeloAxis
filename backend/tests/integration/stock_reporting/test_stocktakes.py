"""Check decisions end to end against PostgreSQL, including overlapping reviews."""

from collections.abc import Iterator
from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime
from threading import Barrier
from uuid import UUID, uuid4

import pytest
from fastapi import HTTPException
from fastapi.testclient import TestClient
from sqlalchemy import Engine, String, delete, func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.modules.audit.models import AuditLog
from app.modules.auth.dependencies import get_current_internal
from app.modules.catalog.models import ProductVariant
from app.modules.inventory import service, stocktake_service
from app.modules.inventory.models import (
    Inventory,
    StockMovement,
    Stocktake,
    StocktakeItem,
)
from app.modules.inventory.schemas import ReviewStocktake, SubmitStocktake
from app.modules.users.models import InternalAccount

from .factories import order_for, variant

TICKETS = "/api/v1/staff/inventory/stocktakes"
ADMIN = "/api/v1/admin/inventory"
APPROVE = {"decision": "APPROVE"}
REJECT = {"decision": "REJECT", "note": "Kiểm tra lại kệ số 2"}


def _as(client: TestClient, account: InternalAccount) -> None:
    client.app.dependency_overrides[get_current_internal] = lambda: account


def _request(*counts: tuple[str, int, int]) -> dict:
    return {
        "reason": "Đối chiếu cuối ca",
        "idempotency_key": uuid4().hex,
        "items": [
            {"variant_id": sku, "expected_version": version, "counted_on_hand": qty}
            for sku, version, qty in counts
        ],
    }


def _account(db: Session, admin: InternalAccount, role: str) -> InternalAccount:
    name = uuid4().hex
    user = InternalAccount(
        created_by=admin.id,
        employee_code=("NV-" if role == "STAFF" else "QT-") + name[:12],
        username=name,
        email=f"{name}@example.test",
        role_code=role,
        full_name="Người kiểm thử",
        email_verified_at=datetime.now(UTC),
        status="ACTIVE",
        password_hash="fixture",
    )
    db.add(user)
    db.flush()
    return user


def test_only_owner_and_admin_read_and_only_admin_posts_deltas(
    client: TestClient, db: Session, admin: InternalAccount, staff: InternalAccount
) -> None:
    one, two, same = [variant(db, admin) for _ in range(3)]
    other = _account(db, admin, "STAFF")
    data = _request((one.id, 1, 7), (two.id, 1, 0), (same.id, 1, 5))
    assert client.post(TICKETS, json=data).status_code == 403
    _as(client, staff)
    resp = client.post(TICKETS, json=data)
    assert resp.status_code == 200, resp.text
    result = resp.json()
    code = result["stocktake_code"]
    assert code.startswith("PKK-") and result["status"] == "PENDING"
    assert result["item_count"] == 3 and result["changed_count"] == 2
    assert result["submitter_code"] == staff.employee_code
    assert "request_key" not in result and result["reviewer_code"] is None
    assert all(item["movement_code"] is None for item in result["items"])
    assert db.get(Inventory, one.id).on_hand == 5
    read = f"{TICKETS}/{result['id']}"
    review = f"{ADMIN}/stocktakes/{result['id']}/review"
    assert client.post(review, json=APPROVE).status_code == 403
    assert (
        client.post(TICKETS, json={**data, "items": data["items"][::-1]}).json()
        == result
    )
    assert (
        client.post(TICKETS, json={**data, "reason": "Khác nội dung"}).status_code
        == 409
    )
    params = {"stocktake_code": code.lower(), "page_size": 1}
    assert client.get(TICKETS, params=params).json()["total"] == 1
    assert client.get(TICKETS, params={**params, "page": 2}).json()["items"] == []
    _as(client, other)
    assert client.get(read).status_code == 404
    assert client.get(TICKETS, params=params).json()["total"] == 0
    _as(client, admin)
    assert client.get(read).json() == result
    settled = client.post(review, json=APPROVE)
    assert settled.status_code == 200, settled.text
    detail = settled.json()
    assert (
        detail["status"] == "APPROVED"
        and detail["reviewer_code"] == admin.employee_code
    )
    assert client.post(review, json=APPROVE).json() == detail
    assert client.post(review, json=REJECT).status_code == 409
    assert (
        client.get(TICKETS, params={**params, "status": "PENDING"}).json()["total"] == 0
    )
    for item, count, version in [(one, 7, 2), (two, 0, 2), (same, 5, 1)]:
        inv = db.get(Inventory, item.id)
        assert (inv.on_hand, inv.reserved, inv.version) == (count, 0, version)
    movements = client.get(f"{ADMIN}/movements", params={"stocktake_code": code}).json()
    assert movements["total"] == 2
    assert {line["movement_code"] for line in detail["items"]} == {
        None,
        *(m["movement_code"] for m in movements["items"]),
    }
    assert all(
        m["stocktake_code"] == code
        and m["employee_code"] == admin.employee_code
        and m["delta_reserved"] == 0
        for m in movements["items"]
    )
    _as(client, staff)
    assert client.post(TICKETS, json=data).json() == detail
    assert sorted(
        db.scalars(select(AuditLog.action).where(AuditLog.entity_id == result["id"]))
    ) == ["STOCKTAKE_APPROVED", "STOCKTAKE_SUBMITTED"]


def test_stale_line_blocks_entire_ticket_but_can_be_rejected(
    client: TestClient, db: Session, admin: InternalAccount, staff: InternalAccount
) -> None:
    one, two = sorted([variant(db, admin), variant(db, admin)], key=lambda i: i.id)
    _as(client, staff)
    data = _request((one.id, 1, 2), (two.id, 1, 4))
    ticket = client.post(TICKETS, json=data).json()
    read = f"{TICKETS}/{ticket['id']}"
    review = f"{ADMIN}/stocktakes/{ticket['id']}/review"
    order = order_for(db, two, 1)
    service.reserve(db, order, two, 1, order.payment_deadline, datetime.now(UTC))
    assert (
        client.post(TICKETS, json={**data, "idempotency_key": uuid4().hex}).status_code
        == 409
    )
    _as(client, admin)
    assert [
        i["variant_id"] for i in client.get(read).json()["items"] if i["stale"]
    ] == [two.id]
    conflict = client.post(review, json=APPROVE)
    assert conflict.status_code == 409 and conflict.json()["code"] == "STOCKTAKE_STALE"
    assert db.get(Inventory, one.id).on_hand == 5
    assert db.get(Inventory, two.id).reserved == 1
    assert client.get(read).json()["status"] == "PENDING"
    assert client.post(review, json={"decision": "REJECT"}).status_code == 422
    rejected = client.post(review, json=REJECT).json()
    assert (
        rejected["status"] == "REJECTED" and rejected["review_note"] == REJECT["note"]
    )
    assert client.post(review, json=REJECT).json() == rejected
    assert client.post(review, json=APPROVE).status_code == 409
    assert not db.scalar(
        select(StockMovement).where(StockMovement.stocktake_id == UUID(ticket["id"]))
    )
    _as(client, staff)
    assert client.get(read).json() == rejected


def test_submission_rejects_duplicates_invalid_counts_and_forged_metadata(
    client: TestClient, db: Session, admin: InternalAccount, staff: InternalAccount
) -> None:
    item = variant(db, admin)
    order = order_for(db, item, 2)
    service.reserve(db, order, item, 2, order.payment_deadline, datetime.now(UTC))
    _as(client, staff)
    line = (item.id, 2, 4)
    for bad in [
        _request(),
        _request(line, line),
        _request((item.id, 2, -1)),
        _request((item.id, 2, 100_006)),
        {**_request(line), "status": "APPROVED"},
        {**_request(line), "submitted_by": str(admin.id)},
    ]:
        assert client.post(TICKETS, json=bad).status_code == 422
    assert client.post(TICKETS, json=_request((item.id, 2, 1))).status_code == 409
    assert client.post(TICKETS, json=_request(("missing", 1, 3))).status_code == 404
    assert (
        client.post(
            TICKETS, json=_request(line), headers={"X-Requested-With": ""}
        ).status_code
        == 403
    )
    client.app.dependency_overrides.pop(get_current_internal)
    assert client.get(TICKETS).status_code == 401
    assert client.post(TICKETS, json=_request(line)).status_code == 401
    assert (
        client.post(f"{ADMIN}/stocktakes/{uuid4()}/review", json=APPROVE).status_code
        == 401
    )


@pytest.fixture
def concurrent_count(engine: Engine) -> Iterator[tuple[UUID, tuple[UUID, UUID], str]]:
    # Both workers must see committed data, so the usual savepoint cannot isolate this case.
    with Session(engine) as db:
        admin = db.scalar(
            select(InternalAccount).filter_by(role_code="ADMIN", status="ACTIVE")
        )
        assert admin
        staff_id = _account(db, admin, "STAFF").id
        admins = (admin.id, _account(db, admin, "ADMIN").id)
        sku = variant(db, admin).id
        db.commit()
    yield staff_id, admins, sku
    with engine.begin() as conn:
        tickets = select(Stocktake.id.cast(String)).where(
            Stocktake.submitted_by == staff_id
        )
        conn.execute(
            delete(AuditLog).where(
                AuditLog.entity_type == "STOCKTAKE", AuditLog.entity_id.in_(tickets)
            )
        )
        conn.execute(delete(StockMovement).where(StockMovement.variant_id == sku))
        conn.execute(delete(StocktakeItem).where(StocktakeItem.variant_id == sku))
        conn.execute(delete(Stocktake).where(Stocktake.submitted_by == staff_id))
        conn.execute(delete(Inventory).where(Inventory.variant_id == sku))
        conn.execute(delete(ProductVariant).where(ProductVariant.id == sku))
        conn.execute(
            delete(InternalAccount).where(InternalAccount.id.in_([staff_id, admins[1]]))
        )


def test_repeated_submit_and_two_admins_serialize_the_decision(
    engine: Engine, concurrent_count: tuple[UUID, tuple[UUID, UUID], str]
) -> None:
    staff_id, admins, sku = concurrent_count
    barrier = Barrier(2, timeout=10)
    data = SubmitStocktake.model_validate(_request((sku, 1, 8)))

    def send(_: int) -> UUID:
        with Session(engine) as db:
            staff = db.get(InternalAccount, staff_id)
            barrier.wait()
            return stocktake_service.submit_stocktake(db, staff, data).id

    def review(actor_id: UUID) -> int:
        with Session(engine) as db:
            actor = db.get(InternalAccount, actor_id)
            barrier.wait()
            try:
                result = stocktake_service.review_stocktake(
                    db, actor, ticket_id, ReviewStocktake(decision="APPROVE")
                )
                assert result.status == "APPROVED"
                return 200
            except HTTPException as exc:
                db.rollback()
                return exc.status_code

    with ThreadPoolExecutor(max_workers=2) as workers:
        ticket_id, duplicate = workers.map(send, range(2))
        assert ticket_id == duplicate
        assert sorted(workers.map(review, admins)) == [200, 409]
    with Session(engine) as db:
        inv = db.get(Inventory, sku)
        assert (inv.on_hand, inv.version) == (8, 2)
        assert db.get(Stocktake, ticket_id).reviewed_by in admins
        assert (
            db.scalar(
                select(func.count(StockMovement.id)).where(
                    StockMovement.stocktake_id == ticket_id
                )
            )
            == 1
        )
        assert (
            db.scalar(
                select(func.count(AuditLog.id)).where(
                    AuditLog.entity_id == str(ticket_id)
                )
            )
            == 2
        )


def test_failed_audit_rolls_back_review_and_every_movement(
    db: Session,
    admin: InternalAccount,
    staff: InternalAccount,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    one, two = variant(db, admin), variant(db, admin)
    ticket = stocktake_service.submit_stocktake(
        db,
        staff,
        SubmitStocktake.model_validate(_request((one.id, 1, 8), (two.id, 1, 0))),
    )

    def fail(*args, **kwargs):
        raise RuntimeError("audit unavailable")

    monkeypatch.setattr(stocktake_service, "record_audit", fail)
    with pytest.raises(RuntimeError, match="audit unavailable"):
        stocktake_service.review_stocktake(
            db, admin, ticket.id, ReviewStocktake(decision="APPROVE")
        )
    db.rollback()
    assert db.get(Stocktake, ticket.id).status == "PENDING"
    assert db.get(Inventory, one.id).on_hand == db.get(Inventory, two.id).on_hand == 5
    assert not db.scalar(
        select(StockMovement).where(StockMovement.stocktake_id == ticket.id)
    )


def test_unchanged_count_is_audited_without_adjustment(
    db: Session, staff: InternalAccount, admin: InternalAccount
) -> None:
    sku = variant(db, admin, stock=0).id
    ticket = stocktake_service.submit_stocktake(
        db, staff, SubmitStocktake.model_validate(_request((sku, 1, 0)))
    )
    final = stocktake_service.review_stocktake(
        db, admin, ticket.id, ReviewStocktake(decision="APPROVE")
    )
    assert final.status == "APPROVED" and final.changed_count == 0
    assert final.items[0].movement_code is None
    assert db.get(Inventory, sku).version == 1


def test_approval_preserves_the_reserved_balance_and_database_guards_each_line(
    db: Session, staff: InternalAccount, admin: InternalAccount
) -> None:
    sku, other = variant(db, admin), variant(db, admin)
    order = order_for(db, sku, 2)
    service.reserve(db, order, sku, 2, order.payment_deadline, datetime.now(UTC))
    ticket = stocktake_service.submit_stocktake(
        db, staff, SubmitStocktake.model_validate(_request((sku.id, 2, 2)))
    )
    approved = stocktake_service.review_stocktake(
        db, admin, ticket.id, ReviewStocktake(decision="APPROVE")
    )
    balance = db.get(Inventory, sku.id)
    assert (balance.on_hand, balance.reserved, balance.version) == (2, 2, 3)
    assert approved.items[0].delta_on_hand == -3
    for variant_id, kind, constraint in (
        (other.id, "ADJUST", "stock_movements_stocktake_fkey"),
        (sku.id, "ADJUST", "stock_movements_stocktake_uidx"),
        (sku.id, "IMPORT", "stock_movements_stocktake_check"),
    ):
        with pytest.raises(IntegrityError) as exc, db.begin_nested():
            db.add(
                StockMovement(
                    variant_id=variant_id,
                    stocktake_id=ticket.id,
                    internal_account_id=admin.id,
                    kind=kind,
                    delta_on_hand=1,
                    delta_reserved=0,
                    reason="Sai liên kết kiểm kê",
                    request_key=uuid4().hex,
                )
            )
            db.flush()
        assert exc.value.orig.diag.constraint_name == constraint


def test_a_user_cannot_review_their_own_ticket_after_changing_role(
    db: Session, staff: InternalAccount, admin: InternalAccount
) -> None:
    sku = variant(db, admin)
    ticket = stocktake_service.submit_stocktake(
        db, staff, SubmitStocktake.model_validate(_request((sku.id, 1, 3)))
    )
    staff.role_code = "ADMIN"
    db.flush()
    with pytest.raises(HTTPException) as denied:
        stocktake_service.review_stocktake(
            db, staff, ticket.id, ReviewStocktake(decision="APPROVE")
        )
    assert denied.value.status_code == 403
    assert db.get(Inventory, sku.id).on_hand == 5
    assert db.get(Stocktake, ticket.id).status == "PENDING"
