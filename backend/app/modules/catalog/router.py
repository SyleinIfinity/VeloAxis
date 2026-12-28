"""Catalog public & admin router (categories, brands, products, variants, images)."""

from __future__ import annotations

from typing import Annotated
from uuid import UUID

from fastapi import (
    APIRouter,
    BackgroundTasks,
    Depends,
    HTTPException,
    Query,
    Request,
    Response,
)
from sqlalchemy.orm import Session

from app.core.customer_mutation import customer_mutation
from app.db.session import get_db
from app.integrations.gcs.storage import MediaStorage
from app.modules.auth.dependencies import (
    get_optional_customer,
    require_admin,
)
from app.modules.catalog import repository as repo
from app.modules.catalog import schemas as s
from app.modules.catalog import service
from app.modules.media.cleanup import cleanup_pending
from app.modules.media.dependencies import get_storage
from app.modules.users.models import Customer, InternalAccount

router = APIRouter(prefix="/api/v1", tags=["catalog"])
admin = APIRouter(
    prefix="/admin", tags=["admin-catalog"], dependencies=[Depends(require_admin)]
)
DB = Annotated[Session, Depends(get_db)]
Admin = Annotated[InternalAccount, Depends(require_admin)]
Storage = Annotated[MediaStorage, Depends(get_storage)]
write = [Depends(customer_mutation)]

__all__ = ["router"]


def _cleanup_after_commit(
    result: tuple[dict, list[UUID]],
    request: Request,
    background: BackgroundTasks,
    storage: MediaStorage,
) -> dict:
    row, queued = result
    if queued:
        background.add_task(
            cleanup_pending, request.app.state.database_session, storage, queued
        )
    return row


@router.get("/categories", response_model=list[s.PublicCategory])
def categories(db: DB, kind: s.Kind | None = None) -> list[dict]:
    return repo.taxonomy(db, "categories", public=True, kind=kind)


@router.get("/brands", response_model=list[s.PublicBrand])
def brands(db: DB) -> list[dict]:
    return repo.taxonomy(db, "brands", public=True)


@router.get("/products", response_model=s.CatalogPage)
def products(
    db: DB,
    filters: Annotated[s.CatalogQuery, Query()],
    response: Response,
    customer: Customer | None = Depends(get_optional_customer),
) -> dict:
    response.headers["Cache-Control"] = "private, no-store"
    customer_id = customer.id if customer else None
    return service.public_catalog(db, filters, customer_id=customer_id)


@router.get("/products/{slug}", response_model=s.CatalogDetail)
def product(db: DB, slug: str) -> dict:
    items = service.public_catalog(db, s.CatalogQuery(page_size=1), slug=slug)["items"]
    if not items:
        raise HTTPException(404, "Không tìm thấy sản phẩm.")
    return items[0]


@router.get("/variants", response_model=list[s.CatalogItem])
def variants(
    db: DB, variant_id: Annotated[list[str], Query(min_length=1, max_length=100)]
) -> list[dict]:
    return service.public_catalog(
        db, s.CatalogQuery(page_size=len(variant_id)), variant_ids=variant_id
    )["items"]


@admin.get("/categories", response_model=list[s.Category])
def admin_categories(db: DB) -> list[dict]:
    return repo.taxonomy(db, "categories", public=False)


@admin.post(
    "/categories", response_model=s.Category, status_code=201, dependencies=write
)
def create_category(db: DB, actor: Admin, payload: s.CategoryCreate) -> dict:
    result, _ = service.save_category(db, payload, actor)
    return result


@admin.patch("/categories/{id}", response_model=s.Category, dependencies=write)
def update_category(
    db: DB,
    actor: Admin,
    id: str,
    payload: s.CategoryPatch,
    request: Request,
    background: BackgroundTasks,
    storage: Storage,
) -> dict:
    return _cleanup_after_commit(
        service.save_category(db, payload, actor, id), request, background, storage
    )


@admin.get("/brands", response_model=list[s.Brand])
def admin_brands(db: DB) -> list[dict]:
    return repo.taxonomy(db, "brands", public=False)


@admin.post("/brands", response_model=s.Brand, status_code=201, dependencies=write)
def create_brand(db: DB, actor: Admin, payload: s.BrandCreate) -> dict:
    result, _ = service.save_brand(db, payload, actor)
    return result


@admin.patch("/brands/{id}", response_model=s.Brand, dependencies=write)
def update_brand(
    db: DB,
    actor: Admin,
    id: str,
    payload: s.BrandPatch,
    request: Request,
    background: BackgroundTasks,
    storage: Storage,
) -> dict:
    return _cleanup_after_commit(
        service.save_brand(db, payload, actor, id), request, background, storage
    )


@admin.get("/products", response_model=s.AdminPage)
def admin_products(
    db: DB,
    q: str | None = None,
    kind: s.Kind | None = None,
    status: s.ProductStatus | None = None,
    category_id: str | None = None,
    brand_id: str | None = None,
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
) -> dict:
    return repo.admin_products(
        db,
        {
            "q": q,
            "kind": kind,
            "status": status,
            "category_id": category_id,
            "brand_id": brand_id,
        },
        page,
        page_size,
    )


@admin.get("/products/{id}", response_model=s.AdminProduct)
def admin_product(db: DB, id: str) -> dict:
    return service.admin_product(db, id)


@admin.post(
    "/products", response_model=s.AdminProduct, status_code=201, dependencies=write
)
def create_product(db: DB, actor: Admin, payload: s.ProductCreate) -> dict:
    return service.save_product(db, payload, actor)


@admin.patch("/products/{id}", response_model=s.AdminProduct, dependencies=write)
def update_product(db: DB, actor: Admin, id: str, payload: s.ProductPatch) -> dict:
    return service.save_product(db, payload, actor, id)


@admin.post("/products/{id}/publish", response_model=s.AdminProduct, dependencies=write)
def publish(db: DB, actor: Admin, id: str, payload: s.Revision) -> dict:
    return service.set_status(db, id, payload.version, "ACTIVE", actor)


@admin.post("/products/{id}/hide", response_model=s.AdminProduct, dependencies=write)
def hide(db: DB, actor: Admin, id: str, payload: s.Revision) -> dict:
    return service.set_status(db, id, payload.version, "HIDDEN", actor)


@admin.post(
    "/products/{id}/discontinue", response_model=s.AdminProduct, dependencies=write
)
def discontinue(db: DB, actor: Admin, id: str, payload: s.Revision) -> dict:
    return service.set_status(db, id, payload.version, "DISCONTINUED", actor)


@admin.post(
    "/products/{id}/variants",
    response_model=s.AdminVariant,
    status_code=201,
    dependencies=write,
)
def create_variant(db: DB, actor: Admin, id: str, payload: s.VariantCreate) -> dict:
    return service.save_variant(db, payload, actor, product_id=id)


@admin.patch("/variants/{id}", response_model=s.AdminVariant, dependencies=write)
def update_variant(db: DB, actor: Admin, id: str, payload: s.VariantPatch) -> dict:
    return service.save_variant(db, payload, actor, key=id)


@admin.put("/products/{id}/images", response_model=s.AdminProduct, dependencies=write)
def replace_images(
    db: DB,
    actor: Admin,
    id: str,
    payload: s.ReplaceImages,
    request: Request,
    background: BackgroundTasks,
    storage: Storage,
) -> dict:
    return _cleanup_after_commit(
        service.replace_images(db, id, payload, actor), request, background, storage
    )


router.include_router(admin)
