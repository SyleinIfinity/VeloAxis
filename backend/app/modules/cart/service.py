"""Customer-scoped cart. All writes serialize on the owner, even before the first insert."""

from dataclasses import dataclass
from datetime import UTC, datetime
from uuid import UUID

from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.modules.cart.models import Cart, CartItem
from app.modules.cart.schemas import (
    AddItem,
    CartDTO,
    CartLine,
    ChangeItem,
    MergeCart,
    RejectedItem,
    SelectItems,
)
from app.modules.pricing.catalog import Sale, conflict, sale_items
from app.modules.users.models import Customer


@dataclass(frozen=True)
class Line:
    quantity: int
    selected: bool


def unavailable(sale: Sale | None, quantity: int) -> str | None:
    if not 1 <= quantity <= 10:
        return "INVALID_QUANTITY"
    if not sale:
        return "PRODUCT_UNAVAILABLE"
    return "OUT_OF_STOCK" if sale.available < quantity else None


class CustomerCart:
    def __init__(self, db: Session, owner: UUID, version: int | None = None):
        self.db = db
        self.owner = owner
        if version is not None:
            customer = db.get(
                Customer, owner, with_for_update=True, populate_existing=True
            )
            if not customer or customer.status != "ACTIVE":
                raise HTTPException(403, "CUSTOMER_INACTIVE")
        self.cart = db.scalar(
            select(Cart)
            .where(Cart.customer_id == owner)
            .with_for_update(read=version is None)
            .execution_options(populate_existing=True)
        )
        self.version = self.cart.version if self.cart else 0
        if version is not None and version != self.version:
            raise conflict("CART_VERSION_CONFLICT")
        self.rows = (
            {
                i.variant_id: i
                for i in db.scalars(
                    select(CartItem)
                    .where(CartItem.cart_id == self.cart.id)
                    .order_by(CartItem.created_at, CartItem.variant_id)
                    .execution_options(populate_existing=True)
                )
            }
            if self.cart
            else {}
        )
        self.lines = {vid: Line(i.quantity, i.selected) for vid, i in self.rows.items()}

    def persist(self) -> None:
        if self.lines == {
            vid: Line(i.quantity, i.selected) for vid, i in self.rows.items()
        }:
            return
        self.version += 1
        now = datetime.now(UTC)
        if self.cart is None:
            self.cart = Cart(customer_id=self.owner, version=self.version)
            self.db.add(self.cart)
            self.db.flush()
        self.cart.version = self.version
        self.cart.updated_at = now
        for vid in self.rows.keys() - self.lines.keys():
            self.db.delete(self.rows[vid])
        for vid, line in self.lines.items():
            row = self.rows.get(vid)
            if row is None:
                row = CartItem(cart_id=self.cart.id, variant_id=vid)
                self.db.add(row)
            if (row.quantity, row.selected) != (line.quantity, line.selected):
                row.quantity, row.selected, row.updated_at = (
                    line.quantity,
                    line.selected,
                    now,
                )
        self.db.flush()

    def verify_selection(self, quantities: dict[str, int]) -> None:
        if quantities != {
            vid: line.quantity for vid, line in self.lines.items() if line.selected
        }:
            raise conflict("CART_SELECTION_CHANGED")

    def remove_purchased(self, ids: set[str]) -> None:
        for vid in ids:
            del self.lines[vid]
        self.persist()

    def render(self, sales: dict[str, Sale]) -> CartDTO:
        items = []
        for vid, line in self.lines.items():
            sale = sales.get(vid)
            v = sale.variant if sale else None
            items.append(
                CartLine(
                    variant_id=vid,
                    sku=v.sku if v else None,
                    product_name=sale.product.name if sale else None,
                    product_slug=sale.product.slug if sale else None,
                    color=v.color if v else None,
                    size=v.size if v else None,
                    image=sale.image if sale else None,
                    unit_price=v.list_price if v else None,
                    quantity=line.quantity,
                    selected=line.selected,
                    unavailable_reason=unavailable(sale, line.quantity),
                    line_total=v.list_price * line.quantity if v else 0,
                )
            )
        return CartDTO(
            version=self.version,
            items=items,
            total_quantity=sum(i.quantity for i in items),
            subtotal=sum(
                i.line_total for i in items if i.selected and not i.unavailable_reason
            ),
        )

    def change(
        self,
        action: AddItem | ChangeItem | SelectItems | MergeCart | None,
        variant_id: str | None = None,
    ) -> CartDTO:
        ids = set(self.lines)
        if isinstance(action, AddItem):
            ids.add(action.variant_id)
        elif isinstance(action, MergeCart):
            ids.update(i.variant_id for i in action.items)
        sales = sale_items(self.db, ids)
        synced = []
        rejected = []
        if isinstance(action, MergeCart):
            incoming: dict[str, Line] = {}
            invalid = {i.variant_id for i in action.items if not 1 <= i.quantity <= 10}
            for i in action.items:
                old = incoming.get(i.variant_id)
                if not old or i.quantity > old.quantity:
                    incoming[i.variant_id] = Line(i.quantity, i.selected)
            for vid, line in incoming.items():
                previous = self.lines.get(vid)
                quantity = (
                    max(line.quantity, previous.quantity) if previous else line.quantity
                )
                error = (
                    unavailable(sales.get(vid), quantity)
                    if vid not in invalid
                    else "INVALID_QUANTITY"
                )
                if error:
                    rejected.append(RejectedItem(variant_id=vid, reason=error))
                else:
                    self.lines[vid] = Line(
                        quantity, previous.selected if previous else line.selected
                    )
                    synced.append(vid)
        elif isinstance(action, SelectItems):
            for vid, line in self.lines.items():
                self.lines[vid] = Line(
                    line.quantity,
                    action.selected and not unavailable(sales.get(vid), line.quantity),
                )
        elif isinstance(action, AddItem):
            vid = action.variant_id
            quantity = self.lines.get(vid, Line(0, True)).quantity + action.quantity
            if quantity > 10:
                raise HTTPException(422, "INVALID_QUANTITY")
            if error := unavailable(sales.get(vid), quantity):
                raise conflict(error)
            self.lines[vid] = Line(quantity, True)
        elif variant_id is not None:
            previous = self.lines.get(variant_id)
            if not previous:
                raise HTTPException(404, "CART_ITEM_NOT_FOUND")
            if action is None:
                del self.lines[variant_id]
            else:
                quantity = action.quantity or previous.quantity
                selected = (
                    previous.selected if action.selected is None else action.selected
                )
                if quantity > previous.quantity or (selected and not previous.selected):
                    if error := unavailable(sales.get(variant_id), quantity):
                        raise conflict(error)
                self.lines[variant_id] = Line(quantity, selected)
        else:
            self.lines.clear()
        self.persist()
        result = self.render(sales)
        result.synced_variant_ids = synced
        result.rejected = rejected
        self.db.commit()
        return result
