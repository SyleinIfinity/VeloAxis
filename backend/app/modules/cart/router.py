from typing import Annotated

from fastapi import APIRouter, Depends, Header, Response
from sqlalchemy.orm import Session

from app.core.customer_mutation import customer_mutation
from app.db.session import get_db
from app.modules.auth.dependencies import get_current_customer, get_locked_customer
from app.modules.cart.schemas import (
    AddItem,
    CartDTO,
    ChangeItem,
    MergeCart,
    SelectItems,
)
from app.modules.cart.service import CustomerCart
from app.modules.pricing.catalog import sale_items
from app.modules.users.models import Customer

router = APIRouter(prefix="/api/v1/me/cart", tags=["cart"])


def writable_cart(
    response: Response,
    version: Annotated[int, Header(alias="X-Cart-Version", ge=0)],
    _: None = Depends(customer_mutation),
    customer: Customer = Depends(get_locked_customer),
    db: Session = Depends(get_db),
) -> CustomerCart:
    response.headers["Cache-Control"] = "private, no-store"
    return CustomerCart(db, customer.id, version)


Writable = Annotated[CustomerCart, Depends(writable_cart)]


@router.get("")
def get_cart(
    response: Response,
    customer: Customer = Depends(get_current_customer),
    db: Session = Depends(get_db),
) -> CartDTO:
    response.headers["Cache-Control"] = "private, no-store"
    cart = CustomerCart(db, customer.id)
    return cart.render(sale_items(db, set(cart.lines)))


@router.post("/items")
def add_item(payload: AddItem, cart: Writable) -> CartDTO:
    return cart.change(payload)


@router.patch("/items/{variant_id}")
def change_item(variant_id: str, payload: ChangeItem, cart: Writable) -> CartDTO:
    return cart.change(payload, variant_id)


@router.delete("/items/{variant_id}")
def delete_item(variant_id: str, cart: Writable) -> CartDTO:
    return cart.change(None, variant_id)


@router.patch("/selection")
def select_items(payload: SelectItems, cart: Writable) -> CartDTO:
    return cart.change(payload)


@router.delete("")
def clear_cart(cart: Writable) -> CartDTO:
    return cart.change(None)


@router.post("/merge")
def merge_cart(payload: MergeCart, cart: Writable) -> CartDTO:
    return cart.change(payload)
