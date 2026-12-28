"""Inventory module owns stock queries, admin adjustments, and reservation ledger."""

from __future__ import annotations

from datetime import UTC, datetime
from typing import Any

from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.codes import format_movement_code
from app.modules.audit.models import record_audit
from app.modules.catalog.models import Product, ProductVariant
from app.modules.inventory.models import Inventory, StockMovement
from app.modules.inventory.reservations import finish, reserve
from app.modules.inventory.schemas import StaffInventoryDTO, StockAdjustmentRequest
from app.modules.users.models import InternalAccount

__all__ = [
    "adjust_stock",
    "finish",
    "initialize_stock",
    "list_staff_inventory",
    "reserve",
]


def initialize_stock(
    db: Session,
    *,
    variant_id: str,
    initial_stock: int,
    actor: InternalAccount,
) -> None:
    """Create initial inventory ledger row (and IMPORT movement) inside caller's transaction."""
    db.add(Inventory(variant_id=variant_id, on_hand=initial_stock, reserved=0))
    if initial_stock > 0:
        db.add(
            StockMovement(
                variant_id=variant_id,
                order_id=None,
                internal_account_id=actor.id,
                kind="IMPORT",
                delta_on_hand=initial_stock,
                delta_reserved=0,
                reason="Nhập kho ban đầu khi tạo SKU",
                request_key=f"init:{variant_id}",
            )
        )
    db.flush()


def list_staff_inventory(db: Session, *, q: str = "") -> list[StaffInventoryDTO]:
    variants_list = list(
        db.scalars(select(ProductVariant).order_by(ProductVariant.sku.asc()))
    )
    products_map = {p.id: p for p in db.scalars(select(Product))}
    invs_map = {i.variant_id: i for i in db.scalars(select(Inventory))}
    needle = q.strip().lower()
    out: list[StaffInventoryDTO] = []
    for v in variants_list:
        p = products_map.get(v.product_id)
        if p is None:
            continue
        if needle and not (
            needle in v.sku.lower()
            or needle in p.name.lower()
            or needle in p.product_code.lower()
        ):
            continue
        inv = invs_map.get(v.id)
        on_hand = inv.on_hand if inv else 0
        reserved = inv.reserved if inv else 0
        out.append(
            StaffInventoryDTO(
                variant_id=v.id,
                sku=v.sku,
                product_id=p.id,
                product_code=p.product_code,
                product_name=p.name,
                on_hand=on_hand,
                reserved=reserved,
                available=on_hand - reserved,
                version=inv.version if inv else 1,
            )
        )
    return out


def adjust_stock(
    db: Session,
    variant_id: str,
    payload: StockAdjustmentRequest,
    actor: InternalAccount,
) -> dict[str, Any]:
    inv = db.scalar(
        select(Inventory).where(Inventory.variant_id == variant_id).with_for_update()
    )
    if inv is None:
        raise HTTPException(404, "Không tìm thấy tồn kho của biến thể.")

    req_key = f"catalog.stock:{variant_id}:{payload.idempotency_key}"
    existing_mv = db.scalars(
        select(StockMovement).where(StockMovement.request_key == req_key)
    ).first()
    if existing_mv is not None:
        if (
            existing_mv.delta_on_hand != payload.delta_on_hand
            or existing_mv.reason != payload.reason
        ):
            raise HTTPException(
                409, "Khóa chống lặp đã được dùng cho lần điều chỉnh khác."
            )
        return {
            "id": variant_id,
            "on_hand": inv.on_hand,
            "reserved": inv.reserved,
            "available": inv.on_hand - inv.reserved,
            "version": inv.version,
            "movement_code": format_movement_code(existing_mv.id),
        }

    new_on_hand = inv.on_hand + payload.delta_on_hand
    if payload.delta_on_hand == 0 or new_on_hand > 2147483647:
        raise HTTPException(422, "Số lượng điều chỉnh tồn không hợp lệ.")
    if new_on_hand < inv.reserved:
        raise HTTPException(409, "Tồn thực không thể thấp hơn lượng đang giữ.")

    old_on_hand = inv.on_hand
    inv.on_hand = new_on_hand
    inv.version += 1
    inv.updated_at = datetime.now(UTC)

    mv = StockMovement(
        variant_id=variant_id,
        order_id=None,
        internal_account_id=actor.id,
        kind="ADJUST",
        delta_on_hand=payload.delta_on_hand,
        delta_reserved=0,
        reason=payload.reason,
        request_key=req_key,
    )
    db.add(mv)
    db.flush()
    mv_code = format_movement_code(mv.id)

    record_audit(
        db,
        actor_type="INTERNAL",
        internal_account_id=actor.id,
        actor_role=actor.role_code,
        action="STOCK_ADJUSTED",
        entity_type="INVENTORY",
        entity_id=variant_id,
        changes={
            "old_on_hand": old_on_hand,
            "new_on_hand": new_on_hand,
            "delta": payload.delta_on_hand,
            "movement_code": mv_code,
        },
        reason=payload.reason,
    )
    db.commit()
    return {
        "id": variant_id,
        "on_hand": inv.on_hand,
        "reserved": inv.reserved,
        "available": inv.on_hand - inv.reserved,
        "version": inv.version,
        "movement_code": mv_code,
    }
