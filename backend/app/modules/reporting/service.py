"""Read-only store-wide KPI aggregate queries for Admin Reporting."""

from __future__ import annotations

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.modules.catalog.models import Brand, Category, Product, ProductVariant
from app.modules.inventory.models import Inventory
from app.modules.operations.models import OperationalIssue
from app.modules.orders.models import Order
from app.modules.reporting.schemas import AdminSummaryDTO
from app.modules.users.models import Customer, InternalAccount
from app.modules.vouchers.models import CustomerVoucher, VoucherRelease


def get_admin_summary(db: Session) -> AdminSummaryDTO:
    return AdminSummaryDTO(
        total_categories=int(db.scalar(select(func.count(Category.id))) or 0),
        total_brands=int(db.scalar(select(func.count(Brand.id))) or 0),
        total_products=int(db.scalar(select(func.count(Product.id))) or 0),
        active_products=int(
            db.scalar(select(func.count(Product.id)).where(Product.status == "ACTIVE"))
            or 0
        ),
        total_variants=int(db.scalar(select(func.count(ProductVariant.id))) or 0),
        total_on_hand=int(
            db.scalar(select(func.coalesce(func.sum(Inventory.on_hand), 0))) or 0
        ),
        total_reserved=int(
            db.scalar(select(func.coalesce(func.sum(Inventory.reserved), 0))) or 0
        ),
        total_orders=int(db.scalar(select(func.count(Order.id))) or 0),
        paid_revenue_vnd=int(
            db.scalar(
                select(func.coalesce(func.sum(Order.total_amount), 0)).where(
                    Order.paid_at.is_not(None)
                )
            )
            or 0
        ),
        active_voucher_releases=int(
            db.scalar(
                select(func.count(VoucherRelease.id)).where(
                    VoucherRelease.status == "ACTIVE"
                )
            )
            or 0
        ),
        issued_vouchers=int(db.scalar(select(func.count(CustomerVoucher.id))) or 0),
        staff_count=int(
            db.scalar(
                select(func.count(InternalAccount.id)).where(
                    InternalAccount.role_code == "STAFF"
                )
            )
            or 0
        ),
        customer_count=int(db.scalar(select(func.count(Customer.id))) or 0),
        open_issues=int(
            db.scalar(
                select(func.count(OperationalIssue.id)).where(
                    OperationalIssue.status.in_(["OPEN", "IN_REVIEW"])
                )
            )
            or 0
        ),
    )
