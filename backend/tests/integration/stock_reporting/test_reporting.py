"""Verify the management reports against isolated ERD v7 data and the handoff to Orders."""

import csv
from datetime import UTC, datetime, timedelta
from io import StringIO
from uuid import uuid4

import pytest
from fastapi import HTTPException
from fastapi.testclient import TestClient
from sqlalchemy import case, select
from sqlalchemy.orm import Session, aliased

from app.modules.auth.dependencies import get_current_internal
from app.modules.orders.models import Order, OrderAssignment, OrderStatusHistory
from app.modules.payments.models import Payment
from app.modules.reporting import repository, service
from app.modules.reporting.schemas import ReportQuery
from app.modules.users.models import InternalAccount
from app.modules.vouchers.models import (
    CustomerVoucher,
    VoucherRedemption,
    VoucherRelease,
)

from .factories import order_for, variant

SUMMARY = "/api/v1/admin/reports/summary"
EXPORT = "/api/v1/admin/reports/export"
# Vietnamese midnight on the first day of a new month and year.
MIDNIGHT = datetime(2030, 12, 31, 17, tzinfo=UTC)
DAY = {"from": "2031-01-01", "to": "2031-01-02", "group_by": "day"}


def _receipt(
    db: Session,
    order: Order,
    at: datetime,
    *,
    allocate: bool = True,
    status: str = "SUCCEEDED",
    mode: str = "TEST",
    env: str = "test",
) -> Payment:
    pay = Payment(
        transaction_code="GD-" + uuid4().hex[:14],
        order_id=order.id,
        idempotency_key=uuid4().hex,
        expected_amount=order.total_amount,
        requested_expires_at=order.payment_deadline,
        status=status,
        paid_at=at if status == "SUCCEEDED" else None,
        paid_amount=order.total_amount if status == "SUCCEEDED" else None,
        payment_mode=mode,
        environment=env,
    )
    db.add(pay)
    db.flush()
    if allocate:
        order.settled_payment_id = pay.id
        order.paid_at = pay.paid_at
        db.flush()
    return pay


@pytest.mark.parametrize(
    "filters",
    [
        {"from": "2030-12-01"},
        {"to": "2030-12-01"},
        {"from": "2031-01-02", "to": "2031-01-01"},
        {"from": "2031-01-01", "to": "2031-01-01"},
        {**DAY, "from": "2030-02-30"},
        {**DAY, "to": "2031-01-02T00:00:00Z"},
        {**DAY, "payment_mode": "ANY"},
        {**DAY, "group_by": "unsupported"},
        {**DAY, "top_n": 101},
    ],
)
def test_invalid_report_period(client: TestClient, filters: dict) -> None:
    for route in (SUMMARY, EXPORT):
        assert client.get(route, params=filters).status_code == 422


def test_staff_cannot_access_reports(
    client: TestClient, db: Session, staff: InternalAccount
) -> None:
    client.app.dependency_overrides[get_current_internal] = lambda: staff
    assert client.get(SUMMARY).status_code == 403
    assert client.get(EXPORT).status_code == 403
    with pytest.raises(HTTPException) as error:
        service.get_admin_chat_stats(db, admin=staff)
    assert error.value.status_code == 403


def test_report_boundaries_and_attempts(
    client: TestClient, db: Session, admin: InternalAccount
) -> None:
    item = variant(db, admin, 2)
    before = MIDNIGHT - timedelta(microseconds=1)
    end = MIDNIGHT + timedelta(days=1)
    paid = order_for(
        db, item, 2, created=before, status="CONFIRMED", discount=10_000, shipping=5_000
    )
    _receipt(db, paid, before, allocate=False, status="FAILED")
    _receipt(
        db, paid, MIDNIGHT, allocate=False
    )  # Unallocated second receipt must never count.
    _receipt(db, paid, MIDNIGHT)
    _receipt(db, order_for(db, item, created=before), before)
    _receipt(db, order_for(db, item, created=MIDNIGHT), end)
    _receipt(db, order_for(db, item, created=MIDNIGHT), MIDNIGHT, mode="LIVE")
    _receipt(db, order_for(db, item, created=MIDNIGHT), MIDNIGHT, env="dev")
    mismatch = _receipt(db, order_for(db, item, created=MIDNIGHT), MIDNIGHT)
    mismatch.paid_amount -= 1
    review = _receipt(db, order_for(db, item, created=MIDNIGHT), MIDNIGHT)
    review.review_required = True
    no_allocation = order_for(
        db, item, created=MIDNIGHT, method="COD", status="COMPLETED"
    )
    no_allocation.paid_at = MIDNIGHT
    order_for(db, item, created=MIDNIGHT, status="CANCELLED")
    order_for(db, item, created=end, status="CANCELLED")
    db.flush()
    res = client.get(SUMMARY, params=DAY)
    assert res.status_code == 200, res.text
    data = res.json()
    assert (
        data["timezone"] == "Asia/Ho_Chi_Minh"
        and data["filters"]["from"] == DAY["from"]
    )
    assert data["total_orders"] == 7
    assert data["cancellation_rate_pct"] == 14.29
    assert data["cancelled_orders"] == 1 and data["orders_by_status"]["COMPLETED"] == 1
    assert data["paid_revenue_vnd"] == 95_000 and data["paid_orders"] == 1
    assert (
        data["subtotal_vnd"] == 100_000
        and data["discount_vnd"] == 10_000
        and data["shipping_vnd"] == 5000
    )
    assert data["top_products"][0]["units_sold"] == 2
    assert data["revenue_series"][0]["period_start"] == "2031-01-01"
    assert data["paid_revenue_vnd"] == sum(
        x["paid_revenue_vnd"] for x in data["revenue_by_method"]
    )
    assert (
        client.get(SUMMARY, params={**DAY, "payment_mode": "LIVE"}).json()[
            "paid_revenue_vnd"
        ]
        == 50_000
    )
    for grain in ("month", "year"):
        both = client.get(
            SUMMARY, params={**DAY, "from": "2030-12-31", "group_by": grain}
        ).json()
        assert both["paid_orders"] == 2 and both["paid_revenue_vnd"] == 145_000
        assert [row["period_start"] for row in both["revenue_series"]] == [
            "2030-12-01" if grain == "month" else "2030-01-01",
            "2031-01-01",
        ]
    stats = service.get_admin_chat_stats(
        db, admin=admin, query=ReportQuery.model_validate(DAY)
    )
    for key in (
        "total_orders",
        "paid_revenue_vnd",
        "revenue_by_method",
        "orders_by_status",
        "low_stock_skus",
        "low_stock_items",
    ):
        assert stats[key] == data[key]
    assert "staff_performance" not in stats
    exported = client.get(EXPORT, params=DAY)
    assert exported.status_code == 200 and exported.headers["content-type"].startswith(
        "text/csv"
    )
    rows = list(csv.reader(StringIO(exported.content.decode("utf-8-sig"))))
    assert ["Tổng quan", "", "Tổng thu (VND)", "95000"] in rows
    assert ["Kỳ thu", "2031-01-01 / STRIPE", "Tổng thu (VND)", "95000"] in rows
    assert ["Bộ lọc", "", "Từ ngày", "2031-01-01"] in rows
    empty = client.get(
        SUMMARY, params={"from": "2020-01-01", "to": "2020-01-02"}
    ).json()
    assert empty["paid_revenue_vnd"] == 0 and empty["cancellation_rate_pct"] is None
    assert empty["total_on_hand"] == data["total_on_hand"]
    assert client.get(SUMMARY).status_code == 200


def test_cod_handoff_with_future_provider_projection(
    db: Session,
    admin: InternalAccount,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    # D01 on dev accepts STRIPE only. Project a future COD row in a SELECT, with no DDL
    # and no change to the writer. This covers the consumer contract, not COD collection.
    item = variant(db, admin)
    order = order_for(db, item, created=MIDNIGHT, method="COD", status="COMPLETED")
    query = ReportQuery.model_validate(DAY)
    assert service.get_admin_summary(db, query).paid_orders == 0
    pay = _receipt(db, order, MIDNIGHT)
    assert (
        service.get_admin_summary(db, query).paid_orders == 0
    )  # STRIPE cannot settle COD.
    projected = select(
        *(
            case((Payment.id == pay.id, "COD"), else_=Payment.provider).label(
                "provider"
            )
            if col.name == "provider"
            else col
            for col in Payment.__table__.c
        )
    ).subquery()
    monkeypatch.setattr(
        repository, "Payment", aliased(Payment, projected, adapt_on_names=True)
    )
    _receipt(db, order_for(db, item, created=MIDNIGHT, status="CONFIRMED"), MIDNIGHT)
    report = service.get_admin_summary(db, query)
    assert report.paid_orders == 2 and report.paid_revenue_vnd == 100_000
    assert {r.method: r.paid_revenue_vnd for r in report.revenue_by_method} == {
        "COD": 50_000,
        "STRIPE": 50_000,
    }


def test_voucher_counts_use_their_own_clocks(
    db: Session, admin: InternalAccount
) -> None:
    item = variant(db, admin)
    earlier = MIDNIGHT - timedelta(hours=2)
    orders = [
        order_for(db, item, created=earlier, discount=5_000, status="COMPLETED")
        for _ in range(3)
    ]
    _receipt(db, orders[0], MIDNIGHT)
    _receipt(db, orders[1], MIDNIGHT)
    program_id = db.scalar(select(VoucherRelease.program_id))
    for i, order in enumerate(orders):
        release = VoucherRelease(
            code=f"PH-{i:06d}-{uuid4().hex}",
            program_id=program_id,
            title="Kiểm thử",
            rule_snapshot={},
            scope_snapshot={},
            channel="PUBLIC",
            starts_at=earlier,
            ends_at=MIDNIGHT + timedelta(days=2),
            quota=10,
            status="ACTIVE",
        )
        db.add(release)
        db.flush()
        voucher = CustomerVoucher(
            voucher_code="VX-" + uuid4().hex[:18],
            issued_at=earlier if i == 0 else MIDNIGHT,
            expires_at=release.ends_at,
            customer_id=order.customer_id,
            release_id=release.id,
            status="USED",
        )
        db.add(voucher)
        db.flush()
        db.add(
            VoucherRedemption(
                voucher_id=voucher.id,
                order_id=order.id,
                customer_id=order.customer_id,
                discount_amount=order.discount_amount,
                status="USED",
                held_at=earlier,
                used_at=MIDNIGHT,
            )
        )
    db.flush()
    report = service.get_admin_summary(
        db, ReportQuery.model_validate({**DAY, "top_n": 1})
    )
    # An earlier issue still contributes to redemptions. An unpaid order contributes
    # to use counts only. Limiting the leaderboard must never limit the totals.
    assert len(report.voucher_performance) == 1
    assert report.issued_vouchers == 2
    assert report.used_vouchers == 3
    assert report.paid_voucher_discount_vnd == report.discount_vnd == 10_000


def test_staff_attribution_uses_latest_assignment_at_closure(
    db: Session,
    staff: InternalAccount,
    admin: InternalAccount,
) -> None:
    item = variant(db, admin)
    employee = InternalAccount(
        employee_code="NV-" + uuid4().hex[:8],
        role_code="STAFF",
        created_by=admin.id,
        username=uuid4().hex,
        email=f"{uuid4().hex}@example.invalid",
        full_name="Nhân viên kiểm thử",
        status="SUSPENDED",
    )
    db.add(employee)
    db.flush()
    for status, owner in [
        ("COMPLETED", employee.id),
        ("CANCELLED", staff.id),
        ("CANCELLED", None),
    ]:
        order = order_for(db, item, created=MIDNIGHT, status=status)
        order.assigned_staff_id = staff.id
        for minute, who in [(1, staff.id), (2, owner), (4, staff.id)]:
            db.add(
                OrderAssignment(
                    order_id=order.id,
                    assigned_by=admin.id,
                    to_staff_id=who,
                    created_at=MIDNIGHT + timedelta(minutes=minute),
                )
            )
        db.add(
            OrderStatusHistory(
                order_id=order.id,
                actor_type="SYSTEM",
                from_status="SHIPPING",
                to_status=status,
                created_at=MIDNIGHT + timedelta(minutes=3),
            )
        )
    db.flush()
    report = service.get_admin_summary(db, ReportQuery.model_validate(DAY))
    assert {
        r.employee_code: (r.completed, r.cancelled) for r in report.staff_performance
    } == {
        employee.employee_code: (1, 0),
        staff.employee_code: (0, 1),
    }


def test_export_keeps_product_names_as_text(
    client: TestClient, db: Session, admin: InternalAccount
) -> None:
    from app.modules.catalog.models import Product

    item = variant(db, admin)
    product = db.get(Product, item.product_id)
    product.name = ' =1+1, "tên thử"'
    _receipt(db, order_for(db, item, created=MIDNIGHT), MIDNIGHT)
    exported = client.get(EXPORT, params=DAY)
    assert exported.status_code == 200
    rows = list(csv.reader(StringIO(exported.content.decode("utf-8-sig"))))
    assert [
        "Bán chạy",
        product.product_code,
        "Tên sản phẩm",
        "'" + product.name,
    ] in rows


def test_stock_alerts_share_the_staff_threshold(
    client: TestClient, db: Session, admin: InternalAccount
) -> None:
    from app.modules.inventory.service import reserve

    item = variant(db, admin, 3)
    empty = variant(db, admin, 0)
    order = order_for(db, item, 2)
    reserve(db, order, item, 2, order.payment_deadline, datetime.now(UTC))
    filters = {"stock_status": "LOW_STOCK", "threshold": 1, "page_size": 100}
    stock = client.get("/api/v1/staff/inventory", params=filters)
    report = client.get(SUMMARY, params={"threshold": 1, "top_n": 100}).json()
    alerts = {row["sku"]: row["available"] for row in report["low_stock_items"]}
    assert int(stock.headers["x-total-count"]) == report["low_stock_skus"]
    assert alerts == {row["sku"]: row["available"] for row in stock.json()}
    assert alerts[item.sku] == 1 and empty.sku not in alerts
    assert report["out_of_stock_skus"] >= 1
