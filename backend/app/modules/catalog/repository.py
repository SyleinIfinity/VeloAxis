"""Catalog PostgreSQL repository refactored cleanly for ERD v7 (42 tables)."""

from __future__ import annotations

import json
from typing import Any, Literal
from uuid import UUID, uuid4

from sqlalchemy import text
from sqlalchemy.orm import Session

from app.modules.catalog.schemas import CatalogQuery

Row = dict[str, Any]
Table = Literal["categories", "brands", "products", "product_variants", "inventories"]

# ERD v7 single source of truth on inventories (C01: variant_id, on_hand, reserved)
AVAILABLE = "greatest(coalesce(i.on_hand, 0) - coalesce(i.reserved, 0), 0)"
PUBLIC_CATEGORIES = """WITH RECURSIVE public_categories AS (
    SELECT id, kind FROM categories WHERE parent_id IS NULL AND is_active
    UNION
    SELECT c.id, c.kind FROM categories c
    JOIN public_categories p ON p.id = c.parent_id AND p.kind = c.kind
    WHERE c.is_active
)"""
PUBLIC_VARIANT_FROM = """FROM products p
    JOIN categories c ON c.id = p.category_id
    JOIN product_variants v ON v.product_id = p.id
    LEFT JOIN inventories i ON i.variant_id = v.id"""
PUBLIC_CATEGORY_MATCH = (
    "EXISTS (SELECT 1 FROM public_categories pc "
    "WHERE pc.id = p.category_id AND pc.kind = p.kind)"
)
PUBLIC_VISIBILITY = (
    "p.status = 'ACTIVE' AND v.status = 'ACTIVE' AND v.list_price > 0 AND "
    + PUBLIC_CATEGORY_MATCH
)


def query(db: Session, sql: str, **params: Any) -> list[Row]:
    return [dict(row) for row in db.execute(text(sql), params).mappings()]


def lookup(db: Session, table: Table, key: str, *, lock: bool = False) -> Row | None:
    pk_col = "variant_id" if table == "inventories" else "id"
    suffix = " FOR UPDATE" if lock else ""
    result = query(db, f"SELECT * FROM {table} WHERE {pk_col} = :id{suffix}", id=key)
    return result[0] if result else None


def write(db: Session, table: Table, data: Row, key: str | None = None) -> Row:
    pk_col = "variant_id" if table == "inventories" else "id"
    json_columns = {"option_values", "specifications", "source_info"}
    bindings = {
        column: f"CAST(:{column} AS jsonb)" if column in json_columns else f":{column}"
        for column in data
    }
    values = {
        column: json.dumps(value) if column in json_columns else value
        for column, value in data.items()
    }
    if key is None:
        if pk_col not in values:
            values[pk_col] = str(uuid4())
            columns = ", ".join([pk_col, *bindings])
            params = ", ".join([f":{pk_col}", *bindings.values()])
        else:
            columns = ", ".join(bindings)
            params = ", ".join(bindings.values())
        sql = f"INSERT INTO {table} ({columns}) VALUES ({params})"
    else:
        values["__pk"] = key
        changes = [f"{column}={value}" for column, value in bindings.items()]
        changes.extend(("version=version+1", "updated_at=now()"))
        sql = f"UPDATE {table} SET {', '.join(changes)} WHERE {pk_col} = :__pk"
    return query(db, sql + " RETURNING *", **values)[0]


def taxonomy(
    db: Session,
    table: Literal["categories", "brands"],
    *,
    public: bool,
    kind: str | None = None,
    key: str | None = None,
) -> list[Row]:
    category = table == "categories"
    asset_col = "t.cover_asset_id" if category else "t.logo_asset_id"
    purpose = "CATEGORY" if category else "BRAND"
    order = "t.sort_order, t.name, t.id" if category else "t.name, t.id"
    clauses = []
    if public:
        clauses.append(
            "t.id IN (SELECT id FROM public_categories)" if category else "t.is_active"
        )
    if kind is not None:
        clauses.append("t.kind = :kind")
    if key is not None:
        clauses.append("t.id = :id")
    where = " WHERE " + " AND ".join(clauses) if clauses else ""
    extra = ", t.cover_asset_id AS cover" if category else ""
    cte = PUBLIC_CATEGORIES if public and category else ""
    return query(
        db,
        f"""{cte} SELECT t.*{extra},
            coalesce('/api/v1/media/' || a.id || '/url?redirect=true', '') AS image
        FROM {table} t
        LEFT JOIN media_assets a
          ON a.id = {asset_col}
         AND a.purpose = :purpose
         AND a.status = 'READY'
         AND a.visibility = 'PUBLIC_CATALOG'
         AND a.deleted_at IS NULL
        {where}
        ORDER BY {order}""",
        kind=kind,
        id=key,
        purpose=purpose,
    )


def images(
    db: Session, product_ids: list[str], *, public: bool
) -> dict[str, list[Row]]:
    if not product_ids:
        return {}
    items = query(
        db,
        """SELECT pi.product_id, pi.asset_id, pi.sort_order,
            pi.variant_id, pi.alt_text, pi.is_primary,
            '/api/v1/media/' || a.id || '/url?redirect=true' AS url
        FROM product_images pi
        JOIN media_assets a ON a.id = pi.asset_id
        LEFT JOIN product_variants v
          ON v.id = pi.variant_id AND v.product_id = pi.product_id
        WHERE pi.product_id = ANY(:ids)
          AND a.status = 'READY'
          AND a.visibility = 'PUBLIC_CATALOG'
          AND a.purpose = 'PRODUCT'
          AND a.bucket <> '' AND a.object_key <> ''
          AND a.deleted_at IS NULL
          AND (NOT :public OR pi.variant_id IS NULL OR v.status = 'ACTIVE')
        ORDER BY pi.is_primary DESC, pi.sort_order, pi.asset_id""",
        ids=product_ids,
        public=public,
    )
    grouped: dict[str, list[Row]] = {}
    for item in items:
        grouped.setdefault(item.pop("product_id"), []).append(item)
    return grouped


def image_for_variant(images: list[Row], variant_id: str) -> Row | None:
    matching = [image for image in images if image["variant_id"] == variant_id]
    if matching:
        return min(matching, key=lambda image: (image["sort_order"], image["asset_id"]))
    return next(
        (image for image in images if image["variant_id"] is None),
        None,
    )


def publication_checks(
    db: Session, product_id: str, category_id: str | None, kind: str
) -> Row:
    return query(
        db,
        f"""{PUBLIC_CATEGORIES}
        SELECT {PUBLIC_CATEGORY_MATCH} AS category_ok,
               EXISTS (SELECT 1 FROM product_variants v
                       WHERE v.product_id=p.id AND v.status='ACTIVE'
                         AND v.list_price>0) AS variant_ok,
               EXISTS (SELECT 1 FROM product_variants v JOIN inventories i ON i.variant_id=v.id
                       WHERE v.product_id=p.id AND v.status='ACTIVE' AND v.list_price>0
                         AND i.on_hand >= i.reserved AND i.reserved >= 0) AS inventory_ok
        FROM (VALUES (CAST(:id AS text), CAST(:category_id AS text), CAST(:kind AS text)))
            AS p(id, category_id, kind)""",
        id=product_id,
        category_id=category_id,
        kind=kind,
    )[0]


def public_skus(db: Session, variant_ids: list[str] | None) -> list[Row]:
    if variant_ids == []:
        return []
    criteria = " AND v.id=ANY(:ids)" if variant_ids is not None else ""
    return query(
        db,
        f"""{PUBLIC_CATEGORIES}
        SELECT v.id, v.sku, p.product_code, p.id AS product_id, p.name AS product_name, p.slug,
               p.category_id, c.name AS category_name, b.name AS brand,
               p.kind, v.list_price, {AVAILABLE} AS available,
               coalesce(v.color,'') AS color, coalesce(v.size,'') AS size
        {PUBLIC_VARIANT_FROM}
        LEFT JOIN brands b ON b.id = p.brand_id AND b.is_active
        WHERE {PUBLIC_VISIBILITY}{criteria}
        ORDER BY v.id""",
        ids=variant_ids,
    )


def is_public_image(db: Session, asset_id: UUID, purpose: str) -> bool:
    conditions = {
        "BRAND": "SELECT 1 FROM brands WHERE logo_asset_id=:id AND is_active",
        "CATEGORY": """SELECT 1 FROM categories WHERE cover_asset_id=:id
                       AND id IN (SELECT id FROM public_categories)""",
        "PRODUCT": f"""SELECT 1 {PUBLIC_VARIANT_FROM}
            JOIN product_images pi ON pi.product_id=p.id
                AND (pi.variant_id IS NULL OR pi.variant_id=v.id)
            WHERE pi.asset_id=:id AND {PUBLIC_VISIBILITY}""",
    }
    condition = conditions.get(purpose)
    return bool(
        condition
        and query(db, PUBLIC_CATEGORIES + " " + condition + " LIMIT 1", id=asset_id)
    )


def catalog(
    db: Session,
    filters: CatalogQuery,
    *,
    slug: str | None = None,
    variant_ids: list[str] | None = None,
    voucher_variant_ids: list[str] | None = None,
) -> Row:
    params = filters.model_dump(exclude_none=True)
    params.update(
        slug=slug, variant_ids=variant_ids, voucher_variant_ids=voucher_variant_ids
    )
    predicates = {
        "kind": "p.kind = :kind",
        "category_id": "p.category_id = :category_id",
        "brand_id": "p.brand_id = :brand_id",
        "price_min": "v.list_price >= :price_min",
        "price_max": "v.list_price <= :price_max",
        "color": "lower(coalesce(v.color, '')) = lower(:color)",
        "size": "lower(coalesce(v.size, '')) = lower(:size)",
        "q": (
            "(strpos(lower(p.name), lower(:q)) > 0 "
            "OR strpos(lower(p.product_code), lower(:q)) > 0 "
            "OR strpos(lower(v.sku), lower(:q)) > 0)"
        ),
        "in_stock": f"({AVAILABLE} > 0) = :in_stock",
        "slug": "p.slug = :slug",
        "variant_ids": "v.id = ANY(:variant_ids)",
        "voucher_variant_ids": "v.id = ANY(:voucher_variant_ids)",
    }
    clauses = [PUBLIC_VISIBILITY]
    clauses.extend(
        sql for name, sql in predicates.items() if params.get(name) is not None
    )
    source = (
        PUBLIC_VARIANT_FROM
        + " LEFT JOIN brands b ON b.id = p.brand_id WHERE "
        + " AND ".join(clauses)
    )
    total = query(
        db,
        PUBLIC_CATEGORIES + " SELECT count(DISTINCT p.id) AS total " + source,
        **params,
    )[0]["total"]
    pages = max(1, (total + filters.page_size - 1) // filters.page_size)
    page = min(filters.page, pages)
    order = {
        "newest": "p.created_at DESC",
        "name_asc": "p.name",
        "price_asc": "price_min",
        "price_desc": "price_min DESC",
    }[filters.sort]
    records = query(
        db,
        f"""{PUBLIC_CATEGORIES}
        SELECT p.id, p.product_code, p.slug, p.name, p.kind,
            p.category_id AS category, c.name AS category_name,
            p.brand_id, b.name AS brand,
            coalesce(p.description, p.short_description, '') AS description,
            p.specifications AS specs, p.warranty_months,
            min(v.list_price) AS price_min, max(v.list_price) AS price_max,
            bool_or({AVAILABLE} > 0) AS in_stock,
            array_agg(v.id ORDER BY v.id) AS matched_variant_ids,
            false AS has_voucher,
            jsonb_agg(jsonb_build_object(
                'id', v.id,
                'sku', v.sku,
                'barcode', v.barcode,
                'color', coalesce(v.color, ''),
                'size', coalesce(v.size, ''),
                'list_price', v.list_price,
                'in_stock', {AVAILABLE} > 0,
                'option_values', v.option_values,
                'option_key', v.option_key,
                'specs', v.specifications,
                'image', ''
            ) ORDER BY v.id) AS variants
        {source}
        GROUP BY p.id, c.name, b.name
        ORDER BY {order}, p.id
        LIMIT :limit OFFSET :offset""",
        **params,
        limit=filters.page_size,
        offset=(page - 1) * filters.page_size,
    )
    media = images(db, [row["id"] for row in records], public=True)
    for row in records:
        all_images = media.get(row["id"], [])
        row["images"] = all_images
        matched_images = [
            image
            for image in all_images
            if image["variant_id"] is None
            or image["variant_id"] in row["matched_variant_ids"]
        ]
        primary = next(
            (image["url"] for image in matched_images if image["is_primary"]),
            matched_images[0]["url"] if matched_images else "",
        )
        for variant in row["variants"]:
            assigned = image_for_variant(all_images, variant["id"])
            variant["image"] = assigned["url"] if assigned else ""
        row["primary_image"] = primary or next(
            (v["image"] for v in row["variants"] if v["image"]), ""
        )
    return {"items": records, "total": total, "page": page, "pages": pages}


def inventory(db: Session, key: str) -> Row | None:
    rows = query(
        db,
        f"""SELECT i.variant_id AS id, i.on_hand, i.reserved,
            {AVAILABLE} AS available, i.version
        FROM inventories i
        JOIN product_variants v ON v.id = i.variant_id
        WHERE i.variant_id = :id""",
        id=key,
    )
    return rows[0] if rows else None


def admin_products(db: Session, params: Row, page: int, size: int) -> Row:
    filters = {
        "id": "p.id",
        "kind": "p.kind",
        "status": "p.status",
        "category_id": "p.category_id",
        "brand_id": "p.brand_id",
    }
    clauses = [
        f"{column} = :{name}"
        for name, column in filters.items()
        if params.get(name) is not None
    ]
    if params.get("q"):
        clauses.append(
            """(strpos(lower(p.name), lower(:q)) > 0
            OR strpos(lower(p.product_code), lower(:q)) > 0
            OR EXISTS (
                SELECT 1 FROM product_variants v
                WHERE v.product_id = p.id
                  AND (strpos(lower(v.sku), lower(:q)) > 0
                       OR strpos(lower(coalesce(v.barcode, '')), lower(:q)) > 0)
            ))"""
        )
    where = " WHERE " + " AND ".join(clauses) if clauses else ""
    total = query(db, "SELECT count(*) AS total FROM products p" + where, **params)[0][
        "total"
    ]
    pages = max(1, (total + size - 1) // size)
    page = min(page, pages)
    records = query(
        db,
        """SELECT p.id, p.product_code, p.slug, p.name, p.kind,
            p.category_id AS category, p.brand_id AS brand,
            coalesce(p.description, '') AS description,
            p.specifications AS specs,
            p.model_name, p.model_year, p.short_description,
            p.warranty_months, p.source_info, p.version, p.status
        FROM products p"""
        + where
        + " ORDER BY p.created_at DESC, p.id LIMIT :limit OFFSET :offset",
        **params,
        limit=size,
        offset=(page - 1) * size,
    )
    ids = [row["id"] for row in records]
    if not ids:
        return {"items": [], "total": total, "page": page, "pages": pages}
    variants = query(
        db,
        f"""SELECT v.id, v.product_id, v.sku, v.barcode,
            coalesce(v.color, '') AS color,
            coalesce(v.size, '') AS size,
            v.list_price, v.status, v.version,
            v.option_values, v.option_key, v.specifications AS specs,
            coalesce(i.on_hand, 0) AS on_hand,
            coalesce(i.reserved, 0) AS reserved,
            {AVAILABLE} AS available
        FROM product_variants v
        LEFT JOIN inventories i ON i.variant_id = v.id
        WHERE v.product_id = ANY(:ids)
        ORDER BY v.sku, v.id""",
        ids=ids,
    )
    by_product: dict[str, list[Row]] = {}
    for variant in variants:
        by_product.setdefault(variant.pop("product_id"), []).append(variant)
    media = images(db, ids, public=False)
    for row in records:
        row["variants"] = by_product.get(row["id"], [])
        row["images"] = media.get(row["id"], [])
        row["sku_count"] = len(row["variants"])
        for field in ("on_hand", "reserved", "available"):
            row[field] = sum(variant[field] for variant in row["variants"])
    return {"items": records, "total": total, "page": page, "pages": pages}
