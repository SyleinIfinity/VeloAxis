"""Stock services shared by Catalog, Checkout, Backoffice and reporting."""

from __future__ import annotations

from dataclasses import dataclass
from datetime import UTC, datetime
from uuid import UUID

from fastapi import HTTPException
from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from app.core.codes import format_movement_code
from app.modules.audit.models import record_audit
from app.modules.inventory.ledger import locked_stock, post_movement, request_key
from app.modules.inventory.models import Inventory, InventoryReservation, StockMovement
from app.modules.inventory.repository import (
    available_by_variant,
    list_movements,
    list_reservations,
    list_stock,
    stock_totals,
)
from app.modules.inventory.reservations import finish, reserve
from app.modules.inventory.schemas import (
    MAX_ADJUSTMENT,
    MAX_STOCK,
    InventoryAdjustmentDTO,
    StockAdjustmentRequest,
    StockCountPreviewDTO,
)
from app.modules.orders.models import OrderItem
from app.modules.users.models import InternalAccount

__all__ = [
    "adjust_stock",
    "available_by_variant",
    "finish",
    "initialize_stock",
    "in_stock_by_variant",
    "list_movements",
    "list_reservations",
    "list_stock",
    "preview_return",
    "preview_stock_count",
    "reserve",
    "stock_totals",
]


def initialize_stock(
    db: Session,
    *,
    variant_id: str,
    initial_stock: int,
    actor: InternalAccount,
) -> None:
    """Create the balance and optional opening entry in Catalog's transaction."""
    if not 0 <= initial_stock <= MAX_STOCK:
        raise HTTPException(422, "Tồn ban đầu không hợp lệ.")
    db.add(Inventory(variant_id=variant_id, on_hand=initial_stock, reserved=0))
    db.flush()
    if initial_stock:
        db.add(
            StockMovement(
                variant_id=variant_id,
                internal_account_id=actor.id,
                kind="IMPORT",
                delta_on_hand=initial_stock,
                delta_reserved=0,
                reason="Nhập kho ban đầu khi tạo SKU",
                request_key=request_key("init", variant_id),
            )
        )
        db.flush()


def in_stock_by_variant(db: Session, variant_ids: list[str]) -> dict[str, bool]:
    """Only for SKUs already authorized by Catalog. Missing rows are unknown."""
    return {
        key: value > 0 for key, value in available_by_variant(db, variant_ids).items()
    }


@dataclass(frozen=True)
class ReturnPreview:
    sellable: int
    damaged: int
    outstanding: int


def preview_return(
    db: Session,
    *,
    order_id: UUID,
    variant_id: str,
    received: int,
    damaged: int,
    previously_received: int,
) -> ReturnPreview:
    """Read-only reconciliation, never authorization to restock.

    Orders must establish failed delivery (not redelivery). Previously received
    includes damaged units, and must come from verified receipts, never a client.
    """
    line = db.get(OrderItem, (order_id, variant_id))
    hold = db.get(InventoryReservation, (order_id, variant_id))
    if line is None or hold is None or hold.status != "CONSUMED":
        raise HTTPException(409, "SKU chưa được xuất cho đơn hàng này.")
    if received <= 0 or not 0 <= damaged <= received or previously_received < 0:
        raise HTTPException(422, "Số lượng hàng hoàn không hợp lệ.")
    outstanding = line.quantity - previously_received - received
    if outstanding < 0:
        raise HTTPException(409, "Số lượng hoàn vượt lượng đã xuất.")
    return ReturnPreview(received - damaged, damaged, outstanding)


def preview_stock_count(
    db: Session, variant_id: str, counted_on_hand: int
) -> StockCountPreviewDTO:
    inv = db.get(Inventory, variant_id, populate_existing=True)
    if inv is None:
        raise HTTPException(404, "Không tìm thấy tồn kho của biến thể.")
    delta = counted_on_hand - inv.on_hand
    return StockCountPreviewDTO(
        variant_id=variant_id,
        expected_version=inv.version,
        on_hand=inv.on_hand,
        reserved=inv.reserved,
        counted_on_hand=counted_on_hand,
        delta_on_hand=delta,
        can_adjust=inv.reserved <= counted_on_hand and 0 < abs(delta) <= MAX_ADJUSTMENT,
    )


def _balance(inv: Inventory, movement: StockMovement) -> InventoryAdjustmentDTO:
    return InventoryAdjustmentDTO(
        id=inv.variant_id,
        on_hand=inv.on_hand,
        reserved=inv.reserved,
        available=inv.on_hand - inv.reserved,
        version=inv.version,
        movement_code=format_movement_code(movement.id),
    )


def adjust_stock(
    db: Session,
    variant_id: str,
    payload: StockAdjustmentRequest,
    actor: InternalAccount,
) -> InventoryAdjustmentDTO:
    if actor.role_code != "ADMIN":
        raise HTTPException(403, "Chỉ quản trị viên được điều chỉnh tồn.")
    inv = locked_stock(db, variant_id)
    # Scope the key to the SKU. Bind it to the submitted version and optional count
    # without exceeding C05's 128-character limit or storing the raw client key.
    prefix = request_key("adjust", variant_id, payload.idempotency_key) + ":"
    key = f"{prefix}{payload.expected_version}:{payload.counted_on_hand}"
    # Recognize pre-migration keys so deployments cannot replay a successful adjustment.
    legacy_key = f"catalog.stock:{variant_id}:{payload.idempotency_key}"
    existing = db.scalar(
        select(StockMovement).where(
            StockMovement.variant_id == variant_id,
            or_(
                StockMovement.request_key.startswith(prefix),
                StockMovement.request_key == legacy_key,
            ),
        )
    )
    if existing:
        if (
            existing.request_key not in (key, legacy_key)
            or existing.internal_account_id != actor.id
            or existing.delta_on_hand != payload.delta_on_hand
            or existing.reason != payload.reason
        ):
            raise HTTPException(
                409, "Khóa chống lặp đã được dùng cho lần điều chỉnh khác."
            )
        return _balance(inv, existing)
    if payload.expected_version is not None and payload.expected_version != inv.version:
        raise HTTPException(409, "VERSION_CONFLICT")
    if payload.delta_on_hand == 0:
        raise HTTPException(422, "Số lượng điều chỉnh tồn phải khác 0.")
    if (
        payload.counted_on_hand is not None
        and inv.on_hand + payload.delta_on_hand != payload.counted_on_hand
    ):
        raise HTTPException(409, "Chênh lệch không khớp với số lượng kiểm kê.")
    old_on_hand = inv.on_hand
    movement = post_movement(
        db,
        inv,
        kind="ADJUST",
        actor_id=actor.id,
        delta_on_hand=payload.delta_on_hand,
        delta_reserved=0,
        reason=payload.reason,
        key=key,
        now=datetime.now(UTC),
    )
    result = _balance(inv, movement)
    record_audit(
        db,
        actor_type="INTERNAL",
        internal_account_id=actor.id,
        actor_role=actor.role_code,
        action="STOCK_COUNT_CONFIRMED"
        if payload.counted_on_hand is not None
        else "STOCK_ADJUSTED",
        entity_type="INVENTORY",
        entity_id=variant_id,
        changes={
            "old_on_hand": old_on_hand,
            "new_on_hand": inv.on_hand,
            "delta": payload.delta_on_hand,
            "counted_on_hand": payload.counted_on_hand,
            "reserved": inv.reserved,
            "movement_code": result.movement_code,
            "version": inv.version,
        },
        reason=payload.reason,
    )
    db.commit()
    return result
