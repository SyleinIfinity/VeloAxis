"""Canonical read model for the Backoffice dashboard, Admin assistant and CSV."""

from __future__ import annotations

from datetime import UTC, datetime
from typing import Any

from fastapi import HTTPException
from sqlalchemy.orm import Session

from app.modules.inventory.service import stock_totals
from app.modules.reporting import repository
from app.modules.reporting.schemas import (
    STORE_TIME,
    AdminSummaryDTO,
    ReportQuery,
    RevenueBucketDTO,
    RevenueDTO,
)
from app.modules.users.models import InternalAccount


def _by_method(buckets: list[RevenueBucketDTO]) -> list[RevenueDTO]:
    return [
        RevenueDTO(
            method=method,
            paid_orders=sum(r.paid_orders for r in buckets if r.method == method),
            paid_revenue_vnd=sum(
                r.paid_revenue_vnd for r in buckets if r.method == method
            ),
        )
        for method in ("STRIPE", "COD")
    ]


def get_admin_summary(db: Session, query: ReportQuery | None = None) -> AdminSummaryDTO:
    """Return one report. The environment comes from the server's session factory."""
    query = query or ReportQuery()
    now = datetime.now(UTC)
    receipts = repository.confirmed_receipts(query, db.info.get("environment", "dev"))
    series = repository.revenue_series(db, receipts, query)
    methods = _by_method(series)
    orders = repository.orders_by_status(db, query)
    total = sum(orders.values())
    cancelled = orders.get("CANCELLED", 0)
    vouchers, issued, used, discount = repository.voucher_performance(
        db, receipts, query
    )
    return AdminSummaryDTO(
        filters=query,
        timezone=STORE_TIME.key,
        as_of=now,
        **repository.snapshot(db, now),
        **stock_totals(db, threshold=query.threshold, limit=query.top_n),
        orders_by_status=orders,
        total_orders=total,
        cancelled_orders=cancelled,
        cancellation_rate_pct=round(100 * cancelled / total, 2) if total else None,
        paid_orders=sum(r.paid_orders for r in methods),
        paid_revenue_vnd=sum(r.paid_revenue_vnd for r in methods),
        subtotal_vnd=sum(r.subtotal_vnd for r in series),
        discount_vnd=sum(r.discount_vnd for r in series),
        shipping_vnd=sum(r.shipping_vnd for r in series),
        revenue_by_method=methods,
        revenue_series=series,
        top_products=repository.top_products(db, receipts, query.top_n),
        issued_vouchers=issued,
        used_vouchers=used,
        paid_voucher_discount_vnd=discount,
        voucher_performance=vouchers,
        staff_performance=repository.staff_performance(db, query),
    )


def get_admin_chat_stats(
    db: Session,
    *,
    admin: InternalAccount,
    query: ReportQuery | None = None,
) -> dict[str, Any]:
    """Read-only aggregate tool. No customers, payment identifiers or staff profiles."""
    if admin.role_code != "ADMIN" or admin.status != "ACTIVE":
        raise HTTPException(403, "Chỉ quản trị viên được xem báo cáo.")
    report = get_admin_summary(db, query)
    stats = report.model_dump(
        mode="json",
        by_alias=True,
        include={
            "filters",
            "timezone",
            "as_of",
            "total_products",
            "active_products",
            "total_orders",
            "orders_by_status",
            "paid_orders",
            "paid_revenue_vnd",
            "revenue_by_method",
            "low_stock_skus",
            "low_stock_items",
            "out_of_stock_skus",
            "active_voucher_releases",
        },
    )
    stats["open_operational_issues"] = report.open_issues
    return stats
