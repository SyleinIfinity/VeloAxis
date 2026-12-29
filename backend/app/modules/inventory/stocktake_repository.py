"""Scoped ticket reads. A single statement reads a decision and its movements."""

from __future__ import annotations

from typing import Any
from uuid import UUID

from fastapi import HTTPException
from sqlalchemy import Select, and_, func, select
from sqlalchemy.orm import Session, aliased

from app.common.pagination import PageResult
from app.core.codes import format_movement_code
from app.modules.catalog.models import Product, ProductVariant
from app.modules.inventory import schemas as s
from app.modules.inventory.models import (
    Inventory,
    StockMovement,
    Stocktake,
    StocktakeItem,
)
from app.modules.inventory.repository import paginate
from app.modules.users.models import InternalAccount


def _scope(actor: InternalAccount) -> Select[Any]:
    reviewer = aliased(InternalAccount)
    stmt = (
        select(
            Stocktake.id,
            Stocktake.stocktake_code,
            Stocktake.status,
            Stocktake.reason,
            InternalAccount.employee_code.label("submitter_code"),
            InternalAccount.full_name.label("submitter_name"),
            Stocktake.submitted_at,
            reviewer.employee_code.label("reviewer_code"),
            reviewer.full_name.label("reviewer_name"),
            Stocktake.reviewed_at,
            Stocktake.review_note,
        )
        .select_from(Stocktake)
        .join(InternalAccount, InternalAccount.id == Stocktake.submitted_by)
        .outerjoin(reviewer, reviewer.id == Stocktake.reviewed_by)
    )
    if actor.role_code != "ADMIN":
        stmt = stmt.where(Stocktake.submitted_by == actor.id)
    return stmt


def list_stocktakes(
    db: Session, actor: InternalAccount, query: s.StocktakeQuery
) -> PageResult[s.StocktakeSummary]:
    counts = (
        select(func.count())
        .select_from(StocktakeItem)
        .where(StocktakeItem.stocktake_id == Stocktake.id)
    )
    changed = counts.where(StocktakeItem.on_hand != StocktakeItem.counted_on_hand)
    stmt = _scope(actor).add_columns(
        counts.scalar_subquery().label("item_count"),
        changed.scalar_subquery().label("changed_count"),
    )
    if query.status:
        stmt = stmt.where(Stocktake.status == query.status)
    if query.stocktake_code:
        stmt = stmt.where(Stocktake.stocktake_code == query.stocktake_code.upper())
    stmt = stmt.order_by(Stocktake.submitted_at.desc(), Stocktake.id.desc())
    return paginate(db, stmt, query, s.StocktakeSummary.model_validate)


def matches_snapshot(item: StocktakeItem, stock: Inventory) -> bool:
    return (
        stock.version == item.expected_version
        and stock.on_hand == item.on_hand
        and stock.reserved == item.reserved
    )


def get_stocktake(
    db: Session, actor: InternalAccount, stocktake_id: UUID
) -> s.StocktakeDetail:
    stmt = (
        _scope(actor)
        .add_columns(
            StocktakeItem,
            Inventory,
            ProductVariant.sku,
            Product.name.label("product_name"),
            StockMovement.id.label("movement_id"),
        )
        .join(StocktakeItem, StocktakeItem.stocktake_id == Stocktake.id)
        .join(Inventory, Inventory.variant_id == StocktakeItem.variant_id)
        .join(ProductVariant, ProductVariant.id == StocktakeItem.variant_id)
        .join(Product, Product.id == ProductVariant.product_id)
        .outerjoin(
            StockMovement,
            and_(
                StockMovement.stocktake_id == StocktakeItem.stocktake_id,
                StockMovement.variant_id == StocktakeItem.variant_id,
            ),
        )
        .where(Stocktake.id == stocktake_id)
        .order_by(ProductVariant.sku)
        .execution_options(populate_existing=True)
    )
    rows = db.execute(stmt).mappings().all()
    if not rows:
        raise HTTPException(404, "Không tìm thấy phiếu kiểm kê.")
    lines = []
    for row in rows:
        item = row[StocktakeItem]
        lines.append(
            s.StocktakeLine(
                variant_id=item.variant_id,
                expected_version=item.expected_version,
                sku=row["sku"],
                product_name=row["product_name"],
                on_hand=item.on_hand,
                reserved=item.reserved,
                counted_on_hand=item.counted_on_hand,
                delta_on_hand=item.counted_on_hand - item.on_hand,
                stale=row["status"] == "PENDING"
                and not matches_snapshot(item, row[Inventory]),
                movement_code=format_movement_code(row["movement_id"])
                if row["movement_id"]
                else None,
            )
        )
    return s.StocktakeDetail.model_validate(
        {
            **rows[0],
            "items": lines,
            "item_count": len(lines),
            "changed_count": sum(line.delta_on_hand != 0 for line in lines),
        }
    )
