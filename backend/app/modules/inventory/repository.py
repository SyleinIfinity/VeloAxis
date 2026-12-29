"""Inventory reads. Filter before counting and limiting rows, including Staff scope."""

from __future__ import annotations

from collections.abc import Callable
from typing import Any

from sqlalchemy import RowMapping, Select, and_, func, or_, select
from sqlalchemy.orm import Session

from app.common.pagination import PageResult, offset_for
from app.core.codes import format_movement_code, format_order_code
from app.modules.catalog.models import Product, ProductVariant
from app.modules.inventory.models import (
    Inventory,
    InventoryReservation,
    StockMovement,
    Stocktake,
)
from app.modules.inventory.schemas import (
    InventoryQuery,
    MovementDTO,
    MovementQuery,
    PageQuery,
    ReservationDTO,
    StaffInventoryDTO,
    StockAvailabilityDTO,
)
from app.modules.orders.models import Order, OrderItem
from app.modules.users.models import InternalAccount


def paginate[T](
    db: Session, stmt: Select[Any], page: PageQuery, convert: Callable[[RowMapping], T]
) -> PageResult[T]:
    total = db.scalar(select(func.count()).select_from(stmt.order_by(None).subquery()))
    rows = db.execute(
        stmt.offset(offset_for(page.page, page.page_size)).limit(page.page_size)
    ).mappings()
    return PageResult(
        [convert(row) for row in rows], page.page, page.page_size, total or 0
    )


def available_by_variant(db: Session, variant_ids: list[str]) -> dict[str, int]:
    """Internal lookup for selected SKUs. Customer-facing callers expose only availability."""
    return dict(
        db.execute(
            select(Inventory.variant_id, Inventory.on_hand - Inventory.reserved).where(
                Inventory.variant_id.in_(variant_ids)
            )
        )
        .tuples()
        .all()
    )


def stock_totals(db: Session, *, threshold: int, limit: int) -> dict[str, Any]:
    available = Inventory.on_hand - Inventory.reserved
    row = (
        db.execute(
            select(
                func.coalesce(func.sum(Inventory.on_hand), 0).label("total_on_hand"),
                func.coalesce(func.sum(Inventory.reserved), 0).label("total_reserved"),
                func.count()
                .filter(available.between(1, threshold))
                .label("low_stock_skus"),
                func.count().filter(available == 0).label("out_of_stock_skus"),
            )
        )
        .mappings()
        .one()
    )
    alerts = (
        select(
            ProductVariant.sku,
            Product.product_code,
            Product.name.label("product_name"),
            available.label("available"),
        )
        .select_from(Inventory)
        .join(ProductVariant, ProductVariant.id == Inventory.variant_id)
        .join(Product, Product.id == ProductVariant.product_id)
        .where(available.between(1, threshold))
        .order_by(available, ProductVariant.sku)
        .limit(limit)
    )
    return {
        **row,
        "low_stock_items": [
            StockAvailabilityDTO.model_validate(item)
            for item in db.execute(alerts).mappings()
        ],
    }


def list_stock(db: Session, query: InventoryQuery) -> PageResult[StaffInventoryDTO]:
    available = Inventory.on_hand - Inventory.reserved
    stmt = (
        select(
            ProductVariant.id.label("variant_id"),
            ProductVariant.sku,
            ProductVariant.product_id,
            Product.product_code,
            Product.name.label("product_name"),
            Inventory.on_hand,
            Inventory.reserved,
            available.label("available"),
            Inventory.version,
        )
        .select_from(ProductVariant)
        .join(Product, Product.id == ProductVariant.product_id)
        .join(Inventory, Inventory.variant_id == ProductVariant.id)
        .order_by(ProductVariant.sku, ProductVariant.id)
    )
    if query.q:
        stmt = stmt.where(
            or_(
                *(
                    column.icontains(query.q, autoescape=True)
                    for column in (
                        ProductVariant.sku,
                        ProductVariant.barcode,
                        Product.name,
                        Product.product_code,
                    )
                )
            )
        )
    if query.stock_status == "LOW_STOCK":
        stmt = stmt.where(available.between(1, query.threshold))
    elif query.stock_status == "OUT_OF_STOCK":
        stmt = stmt.where(available == 0)
    elif query.stock_status == "IN_STOCK":
        stmt = stmt.where(available > 0)
    return paginate(db, stmt, query, StaffInventoryDTO.model_validate)


def list_reservations(
    db: Session, variant_id: str, actor: InternalAccount, page: PageQuery
) -> PageResult[ReservationDTO]:
    stmt = (
        select(
            Order.id.label("order_id"),
            Order.order_number,
            OrderItem.sku,
            OrderItem.quantity,
            InventoryReservation.reserved_at,
            InventoryReservation.expires_at,
        )
        .select_from(InventoryReservation)
        .join(
            OrderItem,
            and_(
                OrderItem.order_id == InventoryReservation.order_id,
                OrderItem.variant_id == InventoryReservation.variant_id,
            ),
        )
        .join(Order, Order.id == OrderItem.order_id)
        .where(
            InventoryReservation.variant_id == variant_id,
            InventoryReservation.status == "RESERVED",
        )
        .order_by(InventoryReservation.reserved_at.desc(), Order.id)
    )
    if actor.role_code != "ADMIN":
        stmt = stmt.where(Order.assigned_staff_id == actor.id)
    return paginate(
        db,
        stmt,
        page,
        lambda r: ReservationDTO(order_code=format_order_code(r["order_number"]), **r),
    )


def list_movements(db: Session, query: MovementQuery) -> PageResult[MovementDTO]:
    stmt = (
        select(
            StockMovement.id,
            Stocktake.stocktake_code,
            StockMovement.variant_id,
            ProductVariant.sku,
            Order.order_number,
            StockMovement.kind,
            StockMovement.delta_on_hand,
            StockMovement.delta_reserved,
            StockMovement.reason,
            InternalAccount.employee_code,
            InternalAccount.full_name.label("actor_name"),
            StockMovement.created_at,
        )
        .select_from(StockMovement)
        .join(ProductVariant, ProductVariant.id == StockMovement.variant_id)
        .outerjoin(Stocktake, Stocktake.id == StockMovement.stocktake_id)
        .outerjoin(Order, Order.id == StockMovement.order_id)
        .outerjoin(
            InternalAccount, InternalAccount.id == StockMovement.internal_account_id
        )
        .order_by(StockMovement.created_at.desc(), StockMovement.id.desc())
    )
    if query.movement_code:
        stmt = stmt.where(StockMovement.id == int(query.movement_code.split("-")[1]))
    if query.stocktake_code:
        stmt = stmt.where(Stocktake.stocktake_code == query.stocktake_code.upper())
    if query.order_code:
        stmt = stmt.where(Order.order_number == int(query.order_code.split("-")[1]))
    if query.sku:
        stmt = stmt.where(func.lower(ProductVariant.sku) == query.sku.lower())
    if query.kind:
        stmt = stmt.where(StockMovement.kind == query.kind)
    if query.start:
        stmt = stmt.where(StockMovement.created_at >= query.start)
    if query.end:
        stmt = stmt.where(StockMovement.created_at < query.end)
    return paginate(
        db,
        stmt,
        query,
        lambda r: MovementDTO(
            movement_code=format_movement_code(r["id"]),
            order_code=format_order_code(r["order_number"])
            if r["order_number"]
            else None,
            **r,
        ),
    )
