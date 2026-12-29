"""Stock mutations run inside the caller's transaction. Caller locks the order first."""

from __future__ import annotations

import hashlib
import json
from collections.abc import Iterable
from datetime import datetime
from uuid import UUID

from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.modules.inventory.models import Inventory, StockMovement
from app.modules.inventory.schemas import MAX_STOCK, MovementKind


def request_key(operation: str, *parts: str) -> str:
    """Bounded key even for 80-character SKUs and 120-character client keys."""
    raw = json.dumps(parts, ensure_ascii=False, separators=(",", ":")).encode()
    return f"{operation}:{hashlib.sha256(raw).hexdigest()}"


def locked_stock(db: Session, variant_id: str) -> Inventory:
    inv = db.get(Inventory, variant_id, with_for_update=True, populate_existing=True)
    if inv is None:
        raise HTTPException(404, "Không tìm thấy tồn kho của biến thể.")
    return inv


def locked_stocks(db: Session, variant_ids: Iterable[str]) -> dict[str, Inventory]:
    """Take all SKU locks in the same byte order for checkout and stocktakes."""
    return {
        inv.variant_id: inv
        for inv in db.scalars(
            select(Inventory)
            .where(Inventory.variant_id.in_(list(variant_ids)))
            .order_by(Inventory.variant_id.collate("C"))
            .with_for_update()
            .execution_options(populate_existing=True)
        )
    }


def post_movement(
    db: Session,
    inv: Inventory,
    *,
    kind: MovementKind,
    delta_on_hand: int,
    delta_reserved: int,
    reason: str,
    key: str,
    now: datetime,
    actor_id: UUID | None = None,
    order_id: UUID | None = None,
    stocktake_id: UUID | None = None,
) -> StockMovement:
    """Apply a single signed delta to a locked SKU and append its matching ledger row."""
    on_hand = inv.on_hand + delta_on_hand
    reserved = inv.reserved + delta_reserved
    if on_hand > MAX_STOCK:
        raise HTTPException(422, "Số lượng vượt giới hạn kho.")
    if reserved < 0 or on_hand < reserved:
        raise HTTPException(409, "Tồn thực không thể thấp hơn lượng đang giữ.")
    inv.on_hand = on_hand
    inv.reserved = reserved
    inv.version += 1
    inv.updated_at = now
    movement = StockMovement(
        variant_id=inv.variant_id,
        order_id=order_id,
        stocktake_id=stocktake_id,
        internal_account_id=actor_id,
        kind=kind,
        delta_on_hand=delta_on_hand,
        delta_reserved=delta_reserved,
        reason=reason,
        request_key=key,
        created_at=now,
    )
    db.add(movement)
    db.flush()
    return movement
