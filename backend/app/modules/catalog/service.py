"""Catalog service (PR #26 Dũng rules + ERD v7 sequences, barcodes, option_key, audit_logs)."""

from __future__ import annotations

import re
import unicodedata
from collections.abc import Iterator
from contextlib import contextmanager
from typing import Any
from uuid import UUID

from fastapi import HTTPException
from sqlalchemy import text
from sqlalchemy.exc import DataError, IntegrityError
from sqlalchemy.orm import Session

from app.core.codes import (
    next_brand_code,
    next_category_code,
    next_product_code,
)
from app.modules.audit.models import record_audit
from app.modules.catalog import repository as repo
from app.modules.catalog import schemas as s
from app.modules.catalog.repository import Row, Table
from app.modules.inventory import service as inventory_service
from app.modules.users.models import InternalAccount

_SLUG_RE = re.compile(r"[^a-z0-9-]+")


def _slugify(value: str) -> str:
    decomposed = unicodedata.normalize("NFKD", value).encode("ascii", "ignore").decode()
    s_val = _SLUG_RE.sub("-", decomposed.strip().lower()).strip("-")
    return re.sub(r"-+", "-", s_val) or "item"


def _compute_option_key(
    color: str | None, size: str | None, option_values: dict[str, Any]
) -> str:
    parts: list[str] = []
    if color and color.strip():
        parts.append(f"color={color.strip().lower()}")
    if size and size.strip():
        parts.append(f"size={size.strip().lower()}")
    for k in sorted(option_values.keys()):
        val = str(option_values[k]).strip().lower()
        if val:
            parts.append(f"{k.strip().lower()}={val}")
    return "|".join(parts) if parts else "DEFAULT"


class VersionConflict(HTTPException):
    code = "VERSION_CONFLICT"

    def __init__(self) -> None:
        super().__init__(409, "Dữ liệu đã thay đổi. Hãy tải lại trước khi lưu.")


def public_catalog(
    db: Session,
    filters: s.CatalogQuery,
    *,
    slug: str | None = None,
    variant_ids: list[str] | None = None,
    customer_id: UUID | None = None,
) -> Row:
    from app.modules.vouchers.service import public_catalog_vouchers

    matches = public_catalog_vouchers(db, filters.release_id, customer_id)
    voucher_ids = list(matches) if filters.has_voucher or filters.release_id else None
    result = repo.catalog(
        db, filters, slug=slug, variant_ids=variant_ids, voucher_variant_ids=voucher_ids
    )
    for item in result["items"]:
        for variant in item["variants"]:
            variant["public_release_ids"] = matches.get(variant["id"], [])
        item["has_voucher"] = any(
            variant["public_release_ids"] for variant in item["variants"]
        )
    return result


@contextmanager
def transaction(db: Session) -> Iterator[None]:
    try:
        yield
        db.commit()
    except (IntegrityError, DataError) as error:
        db.rollback()
        code = getattr(error.orig, "sqlstate", "")
        if code == "23505":
            raise HTTPException(
                409, "Slug, tên, mã SKU, mã vạch hoặc cấu hình đã tồn tại."
            ) from error
        raise HTTPException(422, "Giá trị hoặc tham chiếu không hợp lệ.") from error
    except Exception:
        db.rollback()
        raise


def require_row(db: Session, table: Table, key: str, *, lock: bool = False) -> Row:
    row = repo.lookup(db, table, key, lock=lock)
    if row is None:
        raise HTTPException(404, "Không tìm thấy dữ liệu.")
    return row


def validate_version(row: Row, version: int) -> None:
    if row["version"] != version:
        raise VersionConflict()


def required_values(values: Row, keys: tuple[str, ...]) -> None:
    missing = next(
        (field for field in keys if field in values and values[field] is None), None
    )
    if missing:
        raise HTTPException(422, f"Trường {missing} không được để trống.")


def prepare_patch(payload: s.Revision, row: Row) -> Row:
    validate_version(row, payload.version)
    return payload.model_dump(exclude_unset=True, exclude={"version"})


def validate_asset(db: Session, asset: UUID, purpose: str) -> None:
    available = repo.query(
        db,
        """SELECT id FROM media_assets WHERE id = :id AND purpose = :purpose
        AND status = 'READY' AND visibility = 'PUBLIC_CATALOG' AND deleted_at IS NULL FOR UPDATE""",
        id=asset,
        purpose=purpose,
    )
    if not available:
        raise HTTPException(422, "Ảnh không hợp lệ hoặc chưa sẵn sàng.")


def save_category(
    db: Session,
    payload: s.CategoryCreate | s.CategoryPatch,
    actor: InternalAccount,
    key: str | None = None,
) -> Row:
    with transaction(db):
        db.execute(text("LOCK TABLE categories IN SHARE ROW EXCLUSIVE MODE"))
        old = require_row(db, "categories", key, lock=True) if key is not None else {}
        data = (
            prepare_patch(payload, old)
            if isinstance(payload, s.CategoryPatch)
            else payload.model_dump()
        )
        required_values(data, ("name", "sort_order", "is_active"))
        if key is None:
            data["slug"] = data.get("slug") or _slugify(data["name"])
            data["category_code"] = next_category_code(db)
        elif "slug" in data and data["slug"] is None:
            raise HTTPException(422, "Trường slug không được để trống.")
        if "cover" in data:
            data["cover_asset_id"] = data.pop("cover")
        merged = old | data
        parent = merged.get("parent_id")
        if parent is not None:
            ancestors = repo.query(
                db,
                """WITH RECURSIVE path AS (
                    SELECT id, parent_id, kind FROM categories WHERE id = :parent
                    UNION
                    SELECT c.id, c.parent_id, c.kind FROM categories c JOIN path ON path.parent_id = c.id
                ) SELECT id, kind FROM path""",
                parent=parent,
            )
            if not ancestors or any(
                row["id"] == key or row["kind"] != merged["kind"] for row in ancestors
            ):
                raise HTTPException(422, "Danh mục cha không hợp lệ hoặc tạo vòng lặp.")
        if data.get("cover_asset_id"):
            validate_asset(db, data["cover_asset_id"], "CATEGORY")
        saved = repo.write(db, "categories", data, key)
        record_audit(
            db,
            actor_type="INTERNAL",
            internal_account_id=actor.id,
            actor_role=actor.role_code,
            action="CATEGORY_UPDATED" if key else "CATEGORY_CREATED",
            entity_type="CATEGORY",
            entity_id=saved["id"],
            changes={"category_code": saved["category_code"], "slug": saved["slug"]},
        )
        return repo.taxonomy(db, "categories", public=False, key=saved["id"])[0]


def save_brand(
    db: Session,
    payload: s.BrandCreate | s.BrandPatch,
    actor: InternalAccount,
    key: str | None = None,
) -> Row:
    with transaction(db):
        old = require_row(db, "brands", key, lock=True) if key is not None else {}
        data = (
            prepare_patch(payload, old)
            if isinstance(payload, s.BrandPatch)
            else payload.model_dump()
        )
        required_values(data, ("name", "is_active", "logo_asset_id"))
        if key is None:
            data["slug"] = data.get("slug") or _slugify(data["name"])
            data["brand_code"] = next_brand_code(db)
        elif "slug" in data and data["slug"] is None:
            raise HTTPException(422, "Trường slug không được để trống.")
        if data.get("logo_asset_id"):
            validate_asset(db, data["logo_asset_id"], "BRAND")
        saved = repo.write(db, "brands", data, key)
        record_audit(
            db,
            actor_type="INTERNAL",
            internal_account_id=actor.id,
            actor_role=actor.role_code,
            action="BRAND_UPDATED" if key else "BRAND_CREATED",
            entity_type="BRAND",
            entity_id=saved["id"],
            changes={"brand_code": saved["brand_code"], "slug": saved["slug"]},
        )
        return repo.taxonomy(db, "brands", public=False, key=saved["id"])[0]


def admin_product(db: Session, key: str) -> Row:
    found = repo.admin_products(db, {"id": key}, 1, 1)["items"]
    if not found:
        raise HTTPException(404, "Không tìm thấy sản phẩm.")
    return found[0]


def save_product(
    db: Session,
    payload: s.ProductCreate | s.ProductPatch,
    actor: InternalAccount,
    key: str | None = None,
) -> Row:
    with transaction(db):
        old = require_row(db, "products", key, lock=True) if key is not None else {}
        data = (
            prepare_patch(payload, old)
            if isinstance(payload, s.ProductPatch)
            else payload.model_dump()
        )
        required_values(data, ("name", "description", "specs"))
        if "specs" in data:
            data["specifications"] = data.pop("specs")
        if key is None:
            data["slug"] = data.get("slug") or _slugify(data["name"])
            data["product_code"] = next_product_code(db)
            data["created_by"] = actor.id
        elif "slug" in data and data["slug"] is None:
            raise HTTPException(422, "Trường slug không được để trống.")
        data["updated_by"] = actor.id
        merged = old | data
        cat_id = merged.get("category_id")
        if cat_id is not None:
            category = repo.lookup(db, "categories", cat_id)
            if category is None or category["kind"] != merged["kind"]:
                raise HTTPException(
                    422, "Danh mục phải tồn tại và cùng loại với sản phẩm."
                )
        elif merged.get("status") == "ACTIVE":
            raise HTTPException(422, "Sản phẩm đang bán bắt buộc có danh mục.")
        saved = repo.write(db, "products", data, key)
        record_audit(
            db,
            actor_type="INTERNAL",
            internal_account_id=actor.id,
            actor_role=actor.role_code,
            action="PRODUCT_UPDATED" if key else "PRODUCT_CREATED",
            entity_type="PRODUCT",
            entity_id=saved["id"],
            changes={"product_code": saved["product_code"], "slug": saved["slug"]},
        )
        return admin_product(db, saved["id"])


def set_status(
    db: Session,
    key: str,
    version: int,
    state: s.ProductStatus,
    actor: InternalAccount,
) -> Row:
    with transaction(db):
        row = require_row(db, "products", key, lock=True)
        validate_version(row, version)
        if row["status"] == "DISCONTINUED" and state != "DISCONTINUED":
            raise HTTPException(422, "Sản phẩm đã ngừng bán.")
        if state == "ACTIVE":
            eligible = repo.query(
                db,
                """SELECT 1 FROM products p
                JOIN categories c ON c.id = p.category_id AND c.kind = p.kind AND c.is_active
                JOIN product_variants v ON v.product_id = p.id AND v.status = 'ACTIVE' AND v.list_price > 0
                WHERE p.id = :id LIMIT 1""",
                id=key,
            )
            if not eligible:
                raise HTTPException(
                    422,
                    "Cần danh mục phù hợp đang hiển thị và ít nhất một SKU có giá niêm yết hợp lệ.",
                )
        if row["status"] != state:
            repo.write(db, "products", {"status": state, "updated_by": actor.id}, key)
            record_audit(
                db,
                actor_type="INTERNAL",
                internal_account_id=actor.id,
                actor_role=actor.role_code,
                action=f"PRODUCT_{state}",
                entity_type="PRODUCT",
                entity_id=key,
                changes={"from": row["status"], "to": state},
            )
        return admin_product(db, key)


def save_variant(
    db: Session,
    payload: s.VariantCreate | s.VariantPatch,
    actor: InternalAccount,
    *,
    product_id: str | None = None,
    key: str | None = None,
) -> Row:
    with transaction(db):
        if key is not None:
            product_id = require_row(db, "product_variants", key)["product_id"]
        assert product_id is not None
        require_row(db, "products", product_id, lock=True)
        old = (
            require_row(db, "product_variants", key, lock=True)
            if key is not None
            else {}
        )
        data = (
            prepare_patch(payload, old)
            if isinstance(payload, s.VariantPatch)
            else payload.model_dump()
        )
        initial_stock = int(data.pop("initial_stock", 0) or 0)
        required_values(data, ("sku", "list_price", "option_values", "specs", "status"))
        if "specs" in data:
            data["specifications"] = data.pop("specs")
        if "color" in data and data["color"] == "":
            data["color"] = None
        if "size" in data and data["size"] == "":
            data["size"] = None
        if "barcode" in data and data["barcode"] == "":
            data["barcode"] = None
        if key is None:
            data["product_id"] = product_id
        merged = old | data
        if not old or any(
            field in data for field in ("color", "size", "option_values")
        ):
            opt_key = _compute_option_key(
                merged.get("color"),
                merged.get("size"),
                merged.get("option_values") or {},
            )
            if len(opt_key) > 255:
                raise HTTPException(422, "Tổ hợp thuộc tính SKU quá dài.")
            data["option_key"] = opt_key
        saved = repo.write(db, "product_variants", data, key)
        if key is None:
            inventory_service.initialize_stock(
                db,
                variant_id=saved["id"],
                initial_stock=initial_stock,
                actor=actor,
            )
        record_audit(
            db,
            actor_type="INTERNAL",
            internal_account_id=actor.id,
            actor_role=actor.role_code,
            action="VARIANT_UPDATED" if key else "VARIANT_CREATED",
            entity_type="PRODUCT_VARIANT",
            entity_id=saved["id"],
            changes={
                "sku": saved["sku"],
                "list_price": saved["list_price"],
                "barcode": saved.get("barcode"),
            },
        )
        stock = repo.inventory(db, saved["id"])
        return {
            "id": saved["id"],
            "sku": saved["sku"],
            "barcode": saved.get("barcode"),
            "color": saved.get("color") or "",
            "size": saved.get("size") or "",
            "list_price": saved["list_price"],
            "status": saved["status"],
            "version": saved["version"],
            "option_values": saved.get("option_values") or {},
            "option_key": saved["option_key"],
            "specs": saved.get("specifications") or {},
            "on_hand": stock["on_hand"] if stock else 0,
            "reserved": stock["reserved"] if stock else 0,
            "available": stock["available"] if stock else 0,
        }


def replace_images(
    db: Session, key: str, payload: s.ReplaceImages, actor: InternalAccount
) -> Row:
    with transaction(db):
        row = require_row(db, "products", key, lock=True)
        validate_version(row, payload.version)
        for image in payload.images:
            validate_asset(db, image.asset_id, "PRODUCT")
            if image.variant_id:
                variant = repo.lookup(db, "product_variants", image.variant_id)
                if variant is None or variant["product_id"] != key:
                    raise HTTPException(422, "SKU của ảnh phải thuộc sản phẩm.")
        db.execute(
            text("DELETE FROM product_images WHERE product_id = :id"), {"id": key}
        )
        if payload.images:
            db.execute(
                text(
                    """INSERT INTO product_images
                    (product_id, asset_id, sort_order, variant_id, alt_text, is_primary)
                    VALUES (:product_id, :asset_id, :sort_order, :variant_id, :alt_text, :is_primary)"""
                ),
                [image.model_dump() | {"product_id": key} for image in payload.images],
            )
        repo.write(db, "products", {"updated_by": actor.id}, key)
        record_audit(
            db,
            actor_type="INTERNAL",
            internal_account_id=actor.id,
            actor_role=actor.role_code,
            action="PRODUCT_IMAGES_REPLACED",
            entity_type="PRODUCT",
            entity_id=key,
            changes={"count": len(payload.images)},
        )
        return admin_product(db, key)
