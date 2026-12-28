"""Order-level stock holds. The order owner is responsible for commit or rollback."""

from __future__ import annotations

from datetime import datetime
from uuid import UUID

from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.codes import format_order_code
from app.modules.catalog.models import ProductVariant
from app.modules.inventory.ledger import post_movement, request_key
from app.modules.inventory.models import Inventory, InventoryReservation
from app.modules.orders.models import Order, OrderItem


def reserve(
    db: Session,
    order: Order,
    v: ProductVariant,
    qty: int,
    deadline: datetime,
    now: datetime,
) -> None:
    # Do not trust an earlier quote or a preloaded identity-map row after waiting on a lock.
    inv = db.get(Inventory, v.id, with_for_update=True, populate_existing=True)
    if inv is None:
        raise HTTPException(409, "OUT_OF_STOCK")
    key = (order.id, v.id)
    line = db.get(OrderItem, key)
    if not line or line.quantity != qty or qty <= 0 or deadline <= now:
        raise HTTPException(409, "INVALID_RESERVATION")
    previous = db.get(InventoryReservation, key, populate_existing=True)
    if previous:
        if previous.status == "RESERVED" and previous.expires_at == deadline:
            return
        raise HTTPException(409, "INVALID_RESERVATION")
    if inv.on_hand - inv.reserved < qty:
        raise HTTPException(409, "OUT_OF_STOCK")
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
    post_movement(
        db,
        inv,
        kind="RESERVE",
        order_id=order.id,
        delta_on_hand=0,
        delta_reserved=qty,
        reason=f"Giữ tồn kho cho đơn {format_order_code(order.order_number)}",
        key=request_key("reserve", str(order.id), v.id),
        now=now,
    )


def finish(
    db: Session,
    order: Order,
    now: datetime,
    *,
    consume: bool,
    actor_id: UUID | None = None,
) -> None:
    """Validate the complete order before consuming or releasing any of its holds."""
    items = dict(
        db.execute(
            select(OrderItem.variant_id, OrderItem.quantity).where(
                OrderItem.order_id == order.id
            )
        )
        .tuples()
        .all()
    )
    holds = list(
        db.scalars(
            select(InventoryReservation)
            .where(InventoryReservation.order_id == order.id)
            .order_by(InventoryReservation.variant_id.collate("C"))
            .with_for_update()
            .execution_options(populate_existing=True)
        )
    )
    if not items or set(items) != {r.variant_id for r in holds}:
        raise HTTPException(409, "INCOMPLETE_RESERVATION")
    terminal = "CONSUMED" if consume else "RELEASED"
    if all(r.status == terminal for r in holds):
        return
    stocks = {
        inv.variant_id: inv
        for inv in db.scalars(
            select(Inventory)
            .where(Inventory.variant_id.in_(items))
            .order_by(Inventory.variant_id.collate("C"))
            .with_for_update()
            .execution_options(populate_existing=True)
        )
    }
    if any(
        r.status != "RESERVED"
        or r.variant_id not in stocks
        or stocks[r.variant_id].reserved < items[r.variant_id]
        for r in holds
    ):
        raise HTTPException(409, "INVALID_RESERVATION")
    for r in holds:
        qty = items[r.variant_id]
        r.status = terminal
        if consume:
            r.consumed_at = now
        else:
            r.released_at = now
        kind = "CONSUME" if consume else "RELEASE"
        label = "Xuất hàng" if consume else "Nhả tồn"
        post_movement(
            db,
            stocks[r.variant_id],
            kind=kind,
            order_id=order.id,
            actor_id=actor_id,
            delta_on_hand=-qty if consume else 0,
            delta_reserved=-qty,
            reason=f"{label} cho đơn {format_order_code(order.order_number)}",
            key=request_key(kind.lower(), str(order.id), r.variant_id),
            now=now,
        )
