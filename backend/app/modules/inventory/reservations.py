from __future__ import annotations

from datetime import datetime
from uuid import UUID

from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.codes import format_order_code
from app.modules.catalog.models import ProductVariant
from app.modules.inventory.models import Inventory, InventoryReservation, StockMovement
from app.modules.orders.models import (
    Order,
    OrderItem,
)


def reserve(
    db: Session,
    order: Order,
    v: ProductVariant,
    qty: int,
    deadline: datetime,
    now: datetime,
) -> None:
    db.add(
        InventoryReservation(
            order_id=order.id,
            variant_id=v.id,
            status="RESERVED",
            expires_at=deadline,
            reserved_at=now,
        )
    )
    db.flush()
    inv = db.get(Inventory, v.id)
    if inv is None or inv.on_hand - inv.reserved < qty:
        raise HTTPException(409, "OUT_OF_STOCK")
    inv.reserved += qty
    inv.version += 1
    inv.updated_at = now
    db.add(
        StockMovement(
            variant_id=v.id,
            order_id=order.id,
            internal_account_id=None,
            kind="RESERVE",
            delta_on_hand=0,
            delta_reserved=qty,
            reason=f"Giữ tồn kho cho đơn {format_order_code(order.order_number)}",
            request_key=f"reserve:{order.id}:{v.id}",
        )
    )


def finish(
    db: Session,
    order: Order,
    now: datetime,
    *,
    consume: bool,
    actor_id: UUID | None = None,
) -> None:
    items = {
        i.variant_id: i.quantity
        for i in db.scalars(select(OrderItem).where(OrderItem.order_id == order.id))
    }
    reservations = list(
        db.scalars(
            select(InventoryReservation)
            .where(InventoryReservation.order_id == order.id)
            .order_by(InventoryReservation.variant_id)
            .with_for_update()
        )
    )
    if not items or set(items) != {r.variant_id for r in reservations}:
        raise HTTPException(409, "INCOMPLETE_RESERVATION")
    for r in reservations:
        qty = items[r.variant_id]
        inv = db.get(
            Inventory, r.variant_id, with_for_update=True, populate_existing=True
        )
        if (
            r.status != "RESERVED"
            or inv is None
            or inv.reserved < qty
            or inv.on_hand < qty
        ):
            raise HTTPException(409, "INVALID_RESERVATION")
        inv.reserved -= qty
        inv.version += 1
        inv.updated_at = now
        if consume:
            inv.on_hand -= qty
            r.consumed_at = now
            r.status = "CONSUMED"
        else:
            r.released_at = now
            r.status = "RELEASED"
        kind = "CONSUME" if consume else "RELEASE"
        db.add(
            StockMovement(
                variant_id=r.variant_id,
                order_id=order.id,
                internal_account_id=actor_id,
                kind=kind,
                delta_on_hand=-qty if consume else 0,
                delta_reserved=-qty,
                reason=f"{kind} {format_order_code(order.order_number)}",
                request_key=f"{kind.lower()}:{order.id}:{r.variant_id}",
            )
        )
