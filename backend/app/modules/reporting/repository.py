"""Set-based, read-only reporting queries. Never attribute a payment by order status."""

from __future__ import annotations

from datetime import datetime, time
from typing import Any

from sqlalchemy import Date, Select, and_, cast, func, literal, select, union_all
from sqlalchemy.orm import Session
from sqlalchemy.sql.selectable import Subquery

from app.modules.catalog.models import Brand, Category, Product, ProductVariant
from app.modules.operations.models import OperationalIssue
from app.modules.orders.models import (
    Order,
    OrderAssignment,
    OrderItem,
    OrderStatusHistory,
)
from app.modules.payments.models import Payment
from app.modules.reporting.schemas import (
    STORE_TIME,
    ReportQuery,
    RevenueBucketDTO,
    StaffPerformanceDTO,
    TopProductDTO,
    VoucherReportDTO,
)
from app.modules.users.models import Customer, InternalAccount
from app.modules.vouchers.models import (
    CustomerVoucher,
    VoucherRedemption,
    VoucherRelease,
)


def in_period(stmt: Select[Any], stamp: Any, query: ReportQuery) -> Select[Any]:
    """Use local midnight bounds on the unmodified timestamptz column (half-open)."""
    if query.start and query.end:
        return stmt.where(
            stamp >= datetime.combine(query.start, time.min, STORE_TIME),
            stamp < datetime.combine(query.end, time.min, STORE_TIME),
        )
    return stmt


def confirmed_receipts(query: ReportQuery, environment: str) -> Subquery:
    """C02 points to exactly one allocated D01 attempt. Use its amount and clock."""
    stmt = (
        select(
            Order.id.label("order_id"),
            Order.payment_method.label("method"),
            Order.subtotal_amount,
            Order.discount_amount,
            Order.shipping_fee,
            Payment.paid_at,
            Payment.paid_amount,
        )
        .select_from(Order)
        .join(
            Payment,
            and_(Payment.id == Order.settled_payment_id, Payment.order_id == Order.id),
        )
        .where(
            Payment.status == "SUCCEEDED",
            Payment.review_required.is_(False),
            Payment.environment == environment,
            Payment.payment_mode == query.payment_mode,
            Payment.provider == Order.payment_method,
            Order.payment_method.in_(("STRIPE", "COD")),
            Payment.currency == "VND",
            Order.currency == Payment.currency,
            Payment.expected_amount == Order.total_amount,
            Payment.paid_amount == Order.total_amount,
            Payment.paid_at.is_not(None),
            Order.paid_at.is_not(None),
        )
    )
    return in_period(stmt, Payment.paid_at, query).subquery("receipts")


def revenue_series(
    db: Session, receipts: Subquery, query: ReportQuery
) -> list[RevenueBucketDTO]:
    bucket = cast(
        func.date_trunc(
            query.group_by, func.timezone(STORE_TIME.key, receipts.c.paid_at)
        ),
        Date,
    )
    stmt = (
        select(
            bucket.label("period_start"),
            receipts.c.method,
            func.count().label("paid_orders"),
            func.sum(receipts.c.paid_amount).label("paid_revenue_vnd"),
            func.sum(receipts.c.subtotal_amount).label("subtotal_vnd"),
            func.sum(receipts.c.discount_amount).label("discount_vnd"),
            func.sum(receipts.c.shipping_fee).label("shipping_vnd"),
        )
        .group_by(bucket, receipts.c.method)
        .order_by(bucket, receipts.c.method)
    )
    return [RevenueBucketDTO.model_validate(row) for row in db.execute(stmt).mappings()]


def orders_by_status(db: Session, query: ReportQuery) -> dict[str, int]:
    stmt = (
        select(Order.status, func.count()).group_by(Order.status).order_by(Order.status)
    )
    return dict(db.execute(in_period(stmt, Order.created_at, query)).tuples().all())


def top_products(db: Session, receipts: Subquery, limit: int) -> list[TopProductDTO]:
    # Each order may contain multiple variants of the same product. Use line prices,
    # not the current catalog price or the order total repeated once per line.
    units = func.sum(OrderItem.quantity)
    stmt = (
        select(
            Product.product_code,
            Product.name.label("product_name"),
            units.label("units_sold"),
            func.count(OrderItem.order_id.distinct()).label("paid_orders"),
            func.sum(OrderItem.quantity * OrderItem.unit_price).label("subtotal_vnd"),
        )
        .select_from(receipts)
        .join(OrderItem, OrderItem.order_id == receipts.c.order_id)
        .join(ProductVariant, ProductVariant.id == OrderItem.variant_id)
        .join(Product, Product.id == ProductVariant.product_id)
        .group_by(Product.id)
        .order_by(units.desc(), Product.product_code)
        .limit(limit)
    )
    return [TopProductDTO.model_validate(row) for row in db.execute(stmt).mappings()]


def snapshot(db: Session, now: datetime) -> dict[str, int]:
    def count(column, *conditions):
        return select(func.count(column)).where(*conditions).scalar_subquery()

    stmt = select(
        count(Category.id).label("total_categories"),
        count(Brand.id).label("total_brands"),
        count(Product.id).label("total_products"),
        count(Product.id, Product.status == "ACTIVE").label("active_products"),
        count(ProductVariant.id).label("total_variants"),
        count(
            VoucherRelease.id,
            VoucherRelease.status == "ACTIVE",
            VoucherRelease.starts_at <= now,
            VoucherRelease.ends_at > now,
        ).label("active_voucher_releases"),
        count(InternalAccount.id, InternalAccount.role_code == "STAFF").label(
            "staff_count"
        ),
        count(Customer.id).label("customer_count"),
        count(
            OperationalIssue.id, OperationalIssue.status.in_(("OPEN", "IN_REVIEW"))
        ).label("open_issues"),
    )
    return dict(db.execute(stmt).mappings().one())


def voucher_performance(
    db: Session,
    receipts: Subquery,
    query: ReportQuery,
) -> tuple[list[VoucherReportDTO], int, int, int]:
    # Issuing, using and paying are separate events. Joining the three counts as if
    # they occurred on the same day would discard older vouchers redeemed this month.
    issued = in_period(
        select(
            CustomerVoucher.release_id,
            literal(1).label("issued"),
            literal(0).label("used"),
            literal(0).label("discount"),
        ),
        CustomerVoucher.issued_at,
        query,
    )
    redemption = (
        select(CustomerVoucher.release_id, literal(0), literal(1), literal(0))
        .join(VoucherRedemption, VoucherRedemption.voucher_id == CustomerVoucher.id)
        .where(
            VoucherRedemption.status == "USED", VoucherRedemption.used_at.is_not(None)
        )
    )
    used = in_period(redemption, VoucherRedemption.used_at, query)
    paid = (
        select(
            CustomerVoucher.release_id,
            literal(0),
            literal(0),
            VoucherRedemption.discount_amount,
        )
        .join(VoucherRedemption, VoucherRedemption.voucher_id == CustomerVoucher.id)
        .join(receipts, receipts.c.order_id == VoucherRedemption.order_id)
        .where(
            VoucherRedemption.status == "USED",
            VoucherRedemption.used_at.is_not(None),
            VoucherRedemption.discount_amount == receipts.c.discount_amount,
        )
    )
    events = union_all(issued, used, paid).subquery()
    per_release = (
        select(
            VoucherRelease.code.label("release_code"),
            func.sum(events.c.issued).label("issued"),
            func.sum(events.c.used).label("used"),
            func.sum(events.c.discount).label("paid_discount_vnd"),
        )
        .join(events, events.c.release_id == VoucherRelease.id)
        .group_by(VoucherRelease.code)
        .subquery()
    )
    # Totals are over *all* releases, before limiting the leaderboard.
    rows = (
        db.execute(
            select(
                per_release,
                func.sum(per_release.c.issued).over().label("total_issued"),
                func.sum(per_release.c.used).over().label("total_used"),
                func.sum(per_release.c.paid_discount_vnd)
                .over()
                .label("total_discount"),
            )
            .order_by(
                per_release.c.used.desc(),
                per_release.c.issued.desc(),
                per_release.c.release_code,
            )
            .limit(query.top_n)
        )
        .mappings()
        .all()
    )
    if not rows:
        return [], 0, 0, 0
    return (
        [VoucherReportDTO.model_validate(row) for row in rows],
        int(rows[0]["total_issued"]),
        int(rows[0]["total_used"]),
        int(rows[0]["total_discount"]),
    )


def staff_performance(db: Session, query: ReportQuery) -> list[StaffPerformanceDTO]:
    # Match the last assignment at the terminal event, including unassignments.
    # Do not use today's assignee or count each intermediate handoff as a result.
    history = OrderStatusHistory
    assigned = (
        select(OrderAssignment.to_staff_id)
        .where(
            OrderAssignment.order_id == history.order_id,
            OrderAssignment.created_at <= history.created_at,
        )
        .order_by(OrderAssignment.created_at.desc(), OrderAssignment.id.desc())
        .limit(1)
        .correlate(history)
        .scalar_subquery()
    )
    closed = (
        select(history.order_id, history.to_status, assigned.label("staff_id"))
        .where(history.to_status.in_(("COMPLETED", "CANCELLED")))
        .distinct(history.order_id)
        .order_by(history.order_id, history.created_at.desc(), history.id.desc())
    )
    outcomes = in_period(closed, history.created_at, query).subquery()
    stmt = (
        select(
            InternalAccount.employee_code,
            func.count().filter(outcomes.c.to_status == "COMPLETED").label("completed"),
            func.count().filter(outcomes.c.to_status == "CANCELLED").label("cancelled"),
        )
        .join(outcomes, outcomes.c.staff_id == InternalAccount.id)
        .where(InternalAccount.role_code == "STAFF")
        .group_by(InternalAccount.employee_code)
        .order_by(func.count().desc(), InternalAccount.employee_code)
        .limit(query.top_n)
    )
    return [
        StaffPerformanceDTO.model_validate(row) for row in db.execute(stmt).mappings()
    ]
