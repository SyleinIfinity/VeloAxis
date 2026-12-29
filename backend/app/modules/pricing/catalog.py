"""Read current sale data through Catalog for cart, quotes and orders."""

from dataclasses import dataclass
from uuid import UUID

from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.modules.catalog.models import Category, Product, ProductVariant
from app.modules.catalog.schemas import CatalogQuery
from app.modules.catalog.service import public_catalog
from app.modules.inventory.models import Inventory


def conflict(code: str) -> HTTPException:
    return HTTPException(409, {"code": code, "message": code})


@dataclass(frozen=True)
class Sale:
    variant: ProductVariant
    product: Product
    image: str
    asset_id: UUID | None
    available: int


def sale_items(db: Session, ids: set[str], *, reserve: bool = False) -> dict[str, Sale]:
    if not ids:
        return {}
    query = (
        select(ProductVariant, Product)
        .join(Product, Product.id == ProductVariant.product_id)
        .join(Category, Category.id == Product.category_id)
        .where(ProductVariant.id.in_(ids))
        .order_by(ProductVariant.id)
        .execution_options(populate_existing=True)
    )
    if reserve:
        query = query.with_for_update(read=True)
    rows = db.execute(query).all()
    result = {}
    ordered = sorted(ids)
    for start in range(0, len(ids), 100):
        catalog = public_catalog(
            db, CatalogQuery(page_size=100), variant_ids=ordered[start : start + 100]
        )
        for item in catalog["items"]:
            for variant in item["variants"]:
                url = variant["image"]
                asset = next(
                    (img["asset_id"] for img in item["images"] if img["url"] == url),
                    None,
                )
                result[variant["id"]] = (url, asset)
    inventory = (
        select(Inventory)
        .where(Inventory.variant_id.in_(ids))
        .order_by(Inventory.variant_id)
        .execution_options(populate_existing=True)
    )
    if reserve:
        inventory = inventory.with_for_update()
    available = {i.variant_id: i.on_hand - i.reserved for i in db.scalars(inventory)}
    return {
        v.id: Sale(v, p, *result[v.id], available.get(v.id, 0))
        for v, p in rows
        if v.id in result and v.list_price > 0
    }
