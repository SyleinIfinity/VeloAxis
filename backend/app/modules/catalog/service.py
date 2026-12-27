import json
from collections.abc import Iterator
from contextlib import contextmanager
from uuid import UUID

from fastapi import HTTPException
from sqlalchemy import text
from sqlalchemy.exc import DataError, IntegrityError
from sqlalchemy.orm import Session

from app.modules.catalog import repository as repo
from app.modules.catalog import schemas as s
from app.modules.catalog.repository import Row, Table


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
                409, "Slug, tên, mã SKU hoặc cấu hình đã tồn tại."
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
        """SELECT id FROM media_assets WHERE id=:id AND purpose=:purpose
        AND status='READY' AND visibility='PUBLIC_CATALOG' AND deleted_at IS NULL""",
        id=asset,
        purpose=purpose,
    )
    if not available:
        raise HTTPException(422, "Ảnh không hợp lệ hoặc chưa sẵn sàng.")


def save_category(
    db: Session, payload: s.CategoryCreate | s.CategoryPatch, key: str | None = None
) -> Row:
    with transaction(db):
        # Serialize category moves so concurrent requests cannot create a cycle.
        db.execute(text("LOCK TABLE categories IN SHARE ROW EXCLUSIVE MODE"))
        old = require_row(db, "categories", key, lock=True) if key is not None else {}
        data = (
            prepare_patch(payload, old)
            if isinstance(payload, s.CategoryPatch)
            else payload.model_dump()
        )
        required_values(data, ("name", "slug", "sort_order", "is_active"))
        merged = old | data
        parent = merged["parent_id"]
        if parent is not None:
            ancestors = repo.query(
                db,
                """WITH RECURSIVE path AS (
                SELECT id,parent_id,kind FROM categories WHERE id=:parent
                UNION SELECT c.id,c.parent_id,c.kind FROM categories c JOIN path ON path.parent_id=c.id
            ) SELECT id,kind FROM path""",
                parent=parent,
            )
            if not ancestors or any(
                row["id"] == key or row["kind"] != merged["kind"] for row in ancestors
            ):
                raise HTTPException(422, "Danh mục cha không hợp lệ hoặc tạo vòng lặp.")
        if data.get("cover"):
            validate_asset(db, data["cover"], "CATEGORY")
        saved = repo.write(db, "categories", data, key)
        return repo.taxonomy(db, "categories", public=False, key=saved["id"])[0]


def save_brand(
    db: Session, payload: s.BrandCreate | s.BrandPatch, key: str | None = None
) -> Row:
    with transaction(db):
        old = require_row(db, "brands", key, lock=True) if key is not None else {}
        data = (
            prepare_patch(payload, old)
            if isinstance(payload, s.BrandPatch)
            else payload.model_dump()
        )
        required_values(data, ("name", "slug", "is_active"))
        if data.get("logo_asset_id"):
            validate_asset(db, data["logo_asset_id"], "BRAND")
        saved = repo.write(db, "brands", data, key)
        return repo.taxonomy(db, "brands", public=False, key=saved["id"])[0]


def admin_product(db: Session, key: str) -> Row:
    found = repo.admin_products(db, {"id": key}, 1, 1)["items"]
    if not found:
        raise HTTPException(404, "Không tìm thấy sản phẩm.")
    return found[0]


def save_product(
    db: Session,
    payload: s.ProductCreate | s.ProductPatch,
    actor: UUID,
    key: str | None = None,
) -> Row:
    with transaction(db):
        old = require_row(db, "products", key, lock=True) if key is not None else {}
        data = (
            prepare_patch(payload, old)
            if isinstance(payload, s.ProductPatch)
            else payload.model_dump()
        )
        required_values(data, ("name", "slug", "category_id", "description", "specs"))
        if "category_id" in data:
            data["category"] = data.pop("category_id")
        if "brand_id" in data:
            data["brand"] = data.pop("brand_id")
        data["updated_by"] = actor
        if key is None:
            data["created_by"] = actor
        merged = old | data
        category = repo.lookup(db, "categories", merged["category"])
        if category is None or category["kind"] != merged["kind"]:
            raise HTTPException(422, "Danh mục phải tồn tại và cùng loại với sản phẩm.")
        saved = repo.write(db, "products", data, key)
        return admin_product(db, saved["id"])


def set_status(
    db: Session, key: str, version: int, state: s.ProductStatus, actor: UUID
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
                JOIN categories c ON c.id=p.category AND c.kind=p.kind AND c.is_active
                JOIN product_variants v ON v.product=p.id AND v.status='ACTIVE' AND v.list_price>0
                WHERE p.id=:id LIMIT 1""",
                id=key,
            )
            if not eligible:
                raise HTTPException(
                    422,
                    "Cần danh mục phù hợp đang hiển thị và ít nhất một SKU có giá niêm yết hợp lệ.",
                )
        if row["status"] != state:
            repo.write(db, "products", {"status": state, "updated_by": actor}, key)
        return admin_product(db, key)


def save_variant(
    db: Session,
    payload: s.VariantCreate | s.VariantPatch,
    *,
    product_id: str | None = None,
    key: str | None = None,
) -> Row:
    with transaction(db):
        if key is not None:
            product_id = require_row(db, "product_variants", key)["product"]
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
        required_values(
            data,
            ("sku", "list_price", "color", "size", "option_values", "specs", "status"),
        )
        if key is None:
            data.update(product=product_id, image="")
        merged = old | data
        if not old or any(
            field in data for field in ("color", "size", "option_values")
        ):
            option_key = "|".join(
                merged[field].strip().lower() for field in ("color", "size")
            )
            if merged["option_values"]:
                option_key += "|" + json.dumps(
                    merged["option_values"],
                    sort_keys=True,
                    ensure_ascii=False,
                    separators=(",", ":"),
                )
            if len(option_key) > 255:
                raise HTTPException(422, "Tổ hợp thuộc tính SKU quá dài.")
            data["option_key"] = option_key
        if "list_price" in data:
            data["price"] = data["original"] = data["list_price"]
        saved = repo.write(db, "product_variants", data, key)
        if key is None:
            db.execute(
                text("INSERT INTO inventories (id,stock) VALUES (:id,0)"),
                {"id": saved["id"]},
            )
        stock = repo.inventory(db, saved["id"])
        return saved | {
            field: stock[field] if stock else 0
            for field in ("on_hand", "reserved", "available")
        }


def replace_images(db: Session, key: str, payload: s.ReplaceImages, actor: UUID) -> Row:
    with transaction(db):
        row = require_row(db, "products", key, lock=True)
        validate_version(row, payload.version)
        for image in payload.images:
            validate_asset(db, image.asset_id, "PRODUCT")
            if image.variant_id:
                variant = repo.lookup(db, "product_variants", image.variant_id)
                if variant is None or variant["product"] != key:
                    raise HTTPException(422, "SKU của ảnh phải thuộc sản phẩm.")
        db.execute(text("DELETE FROM product_images WHERE product=:id"), {"id": key})
        if payload.images:
            db.execute(
                text("""INSERT INTO product_images(product,asset,priority,variant_id,alt_text,is_primary)
                VALUES (:product,:asset_id,:sort_order,:variant_id,:alt_text,:is_primary)"""),
                [image.model_dump() | {"product": key} for image in payload.images],
            )
        repo.write(db, "products", {"updated_by": actor}, key)
        return admin_product(db, key)


def adjust_stock(db: Session, key: str, payload: s.StockAdjustment, actor: UUID) -> Row:
    with transaction(db):
        require_row(db, "inventories", key, lock=True)
        # Revision 0007 has no request_key in stock_movements. Use a durable audit entry
        # protected by the same inventory row lock and commit it with the movement.
        token = json.dumps(
            ["catalog.stock", key, payload.idempotency_key], separators=(",", ":")
        )
        history = repo.query(
            db,
            "SELECT action FROM audit_logs WHERE entity=:key ORDER BY id LIMIT 1",
            key=token,
        )
        request = [payload.delta_on_hand, payload.reason]
        if history:
            previous = json.loads(history[0]["action"])
            if previous["request"] != request:
                raise HTTPException(
                    409, "Khóa chống lặp đã được dùng cho lần điều chỉnh khác."
                )
            return previous["result"]
        stock = repo.inventory(db, key)
        assert stock is not None
        on_hand = stock["on_hand"] + payload.delta_on_hand
        if payload.delta_on_hand == 0 or on_hand > 2147483647:
            raise HTTPException(422, "Số lượng điều chỉnh tồn không hợp lệ.")
        if on_hand < stock["reserved"]:
            raise HTTPException(409, "Tồn thực không thể thấp hơn lượng đang giữ.")
        changed = repo.write(db, "inventories", {"stock": on_hand}, key)
        result = dict(
            id=key,
            on_hand=on_hand,
            reserved=stock["reserved"],
            available=on_hand - stock["reserved"],
            version=changed["version"],
        )
        db.execute(
            text(
                "INSERT INTO stock_movements(sku,delta,reason) VALUES (:id,:delta,:reason)"
            ),
            {"id": key, "delta": payload.delta_on_hand, "reason": payload.reason},
        )
        db.execute(
            text(
                "INSERT INTO audit_logs(actor,action,entity) VALUES (:actor,:action,:entity)"
            ),
            {
                "actor": actor,
                "action": json.dumps({"request": request, "result": result}),
                "entity": token,
            },
        )
        return result
