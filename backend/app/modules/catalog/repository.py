import json
from typing import Any, Literal
from uuid import uuid4

from sqlalchemy import text
from sqlalchemy.orm import Session

from app.modules.catalog.schemas import CatalogQuery

Row = dict[str, Any]
Table = Literal["categories", "brands", "products", "product_variants", "inventories"]

# Orders created before revision 0007 still hold inventory through reservation rows.
HELD = """greatest(coalesce(i.reserved, 0), (
    SELECT coalesce(sum(oi.qty), 0)
    FROM inventory_reservations r JOIN order_items oi ON oi.order_id=r.order_id AND oi.sku=r.sku
    WHERE r.sku=v.id AND r.state='held'
))"""
AVAILABLE = f"greatest(coalesce(i.stock,0)-{HELD}, 0)"
PUBLIC_VARIANT_FROM = """FROM products p JOIN categories c ON c.id=p.category
    JOIN product_variants v ON v.product=p.id LEFT JOIN inventories i ON i.id=v.id"""
PUBLIC_VISIBILITY = "p.status='ACTIVE' AND c.is_active AND v.status='ACTIVE'"


def query(db: Session, sql: str, **params: Any) -> list[Row]:
    return [dict(row) for row in db.execute(text(sql), params).mappings()]


def lookup(db: Session, table: Table, key: str, *, lock: bool = False) -> Row | None:
    suffix = " FOR UPDATE" if lock else ""
    result = query(db, f"SELECT * FROM {table} WHERE id=:id{suffix}", id=key)
    return result[0] if result else None


def write(db: Session, table: Table, data: Row, key: str | None = None) -> Row:
    # Column names are internal, from Pydantic input fields and fixed DB mappings.
    json_columns = {"option_values", "specs"}
    bindings = {
        column: f"CAST(:{column} AS jsonb)" if column in json_columns else f":{column}"
        for column in data
    }
    values = {
        column: json.dumps(value) if column in json_columns else value
        for column, value in data.items()
    }
    if key is None:
        values["id"] = str(uuid4())
        columns = ", ".join(["id", *bindings])
        params = ", ".join([":id", *bindings.values()])
        sql = f"INSERT INTO {table} ({columns}) VALUES ({params})"
    else:
        values["id"] = key
        changes = [f"{column}={value}" for column, value in bindings.items()]
        changes.extend(("version=version+1", "updated_at=now()"))
        sql = f"UPDATE {table} SET {', '.join(changes)} WHERE id=:id"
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
    asset = "t.cover" if category else "t.logo_asset_id"
    purpose = "CATEGORY" if category else "BRAND"
    order = "t.sort_order,t.name,t.id" if category else "t.name,t.id"
    clauses = ["t.is_active"] if public else []
    if kind is not None:
        clauses.append("t.kind=:kind")
    if key is not None:
        clauses.append("t.id=:id")
    where = " WHERE " + " AND ".join(clauses) if clauses else ""
    return query(
        db,
        f"""SELECT t.*, coalesce('/api/v1/media/' || a.id || '/url?redirect=true','') image
        FROM {table} t LEFT JOIN media_assets a ON a.id={asset} AND a.purpose=:purpose
        AND a.status='READY' AND a.visibility='PUBLIC_CATALOG' AND a.deleted_at IS NULL
        {where} ORDER BY {order}""",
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
        """SELECT pi.product, pi.asset asset_id, pi.priority sort_order,
        pi.variant_id, pi.alt_text, pi.is_primary,
        '/api/v1/media/' || a.id || '/url?redirect=true' AS url
        FROM product_images pi JOIN media_assets a ON a.id=pi.asset
        LEFT JOIN product_variants v ON v.id=pi.variant_id AND v.product=pi.product
        WHERE pi.product=ANY(:ids) AND a.status='READY' AND a.visibility='PUBLIC_CATALOG'
        AND a.purpose='PRODUCT' AND a.deleted_at IS NULL
        AND (NOT :public OR pi.variant_id IS NULL OR v.status='ACTIVE')
        ORDER BY pi.is_primary DESC,pi.priority,pi.asset""",
        ids=product_ids,
        public=public,
    )
    grouped: dict[str, list[Row]] = {}
    for item in items:
        grouped.setdefault(item.pop("product"), []).append(item)
    return grouped


def catalog(
    db: Session,
    filters: CatalogQuery,
    *,
    slug: str | None = None,
    variant_ids: list[str] | None = None,
) -> Row:
    params = filters.model_dump(exclude_none=True)
    params.update(slug=slug, variant_ids=variant_ids)
    predicates = {
        "kind": "p.kind=:kind",
        "category_id": "p.category=:category_id",
        "brand_id": "p.brand=:brand_id",
        "price_min": "v.list_price>=:price_min",
        "price_max": "v.list_price<=:price_max",
        "color": "lower(v.color)=lower(:color)",
        "size": "lower(v.size)=lower(:size)",
        "q": "(strpos(lower(p.name),lower(:q))>0 OR strpos(lower(v.sku),lower(:q))>0)",
        "in_stock": f"({AVAILABLE}>0)=:in_stock",
        "slug": "p.slug=:slug",
        "variant_ids": "v.id=ANY(:variant_ids)",
    }
    clauses = [PUBLIC_VISIBILITY]
    clauses.extend(
        sql for name, sql in predicates.items() if params.get(name) is not None
    )
    # Promotion releases are supplied by the voucher service when its public lookup is available.
    if filters.has_voucher or filters.release_id:
        return {"items": [], "total": 0, "page": 1, "pages": 1}
    source = (
        PUBLIC_VARIANT_FROM
        + " LEFT JOIN brands b ON b.id=p.brand WHERE "
        + " AND ".join(clauses)
    )
    total = query(db, "SELECT count(DISTINCT p.id) AS total " + source, **params)[0][
        "total"
    ]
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
        f"""SELECT p.id,p.slug,p.name,p.kind,p.category,c.name category_name,
        p.brand brand_id,b.name brand,p.description,p.specs,p.warranty_months,
        min(v.list_price) price_min,max(v.list_price) price_max,bool_or({AVAILABLE}>0) in_stock,
        array_agg(v.id ORDER BY v.id) matched_variant_ids, false has_voucher,
        jsonb_agg(jsonb_build_object('id',v.id,'sku',v.sku,'color',v.color,'size',v.size,
            'list_price',v.list_price,'in_stock',{AVAILABLE}>0,'option_values',v.option_values,'specs',v.specs,
            'image',coalesce((SELECT '/api/v1/media/' || a.id || '/url?redirect=true'
                FROM media_assets a WHERE a.id=v.image_asset_id AND a.status='READY' AND a.deleted_at IS NULL
                AND a.visibility='PUBLIC_CATALOG' AND a.purpose='PRODUCT'),v.image,''))
            ORDER BY v.id) variants
        {source} GROUP BY p.id,c.name,b.name ORDER BY {order},p.id LIMIT :limit OFFSET :offset""",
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
        primary = next((image["url"] for image in matched_images), "")
        for variant in row["variants"]:
            assigned = next(
                (
                    image["url"]
                    for image in matched_images
                    if image["variant_id"] == variant["id"]
                ),
                "",
            )
            variant["image"] = assigned or variant["image"] or primary
        row["primary_image"] = primary or next(
            (v["image"] for v in row["variants"] if v["image"]), ""
        )
    return {"items": records, "total": total, "page": page, "pages": pages}


def inventory(db: Session, key: str) -> Row | None:
    rows = query(
        db,
        f"""SELECT i.id,i.stock on_hand,{HELD} reserved,{AVAILABLE} available,i.version
        FROM inventories i JOIN product_variants v ON v.id=i.id WHERE i.id=:id""",
        id=key,
    )
    return rows[0] if rows else None


def admin_products(db: Session, params: Row, page: int, size: int) -> Row:
    filters = {
        "id": "p.id",
        "kind": "p.kind",
        "status": "p.status",
        "category_id": "p.category",
        "brand_id": "p.brand",
    }
    clauses = [
        f"{column}=:{name}"
        for name, column in filters.items()
        if params.get(name) is not None
    ]
    if params.get("q"):
        clauses.append("""(strpos(lower(p.name),lower(:q))>0 OR EXISTS
            (SELECT 1 FROM product_variants v WHERE v.product=p.id AND strpos(lower(v.sku),lower(:q))>0))""")
    where = " WHERE " + " AND ".join(clauses) if clauses else ""
    total = query(db, "SELECT count(*) AS total FROM products p" + where, **params)[0][
        "total"
    ]
    pages = max(1, (total + size - 1) // size)
    page = min(page, pages)
    records = query(
        db,
        "SELECT p.* FROM products p"
        + where
        + " ORDER BY p.created_at DESC,p.id LIMIT :limit OFFSET :offset",
        **params,
        limit=size,
        offset=(page - 1) * size,
    )
    ids = [row["id"] for row in records]
    if not ids:
        return {"items": [], "total": total, "page": page, "pages": pages}
    variants = query(
        db,
        f"""SELECT v.*,coalesce(i.stock,0) on_hand,{HELD} reserved,{AVAILABLE} available
        FROM product_variants v LEFT JOIN inventories i ON i.id=v.id WHERE v.product=ANY(:ids) ORDER BY v.sku,v.id""",
        ids=ids,
    )
    by_product: dict[str, list[Row]] = {}
    for variant in variants:
        by_product.setdefault(variant["product"], []).append(variant)
    media = images(db, ids, public=False)
    for row in records:
        row["variants"] = by_product.get(row["id"], [])
        row["images"] = media.get(row["id"], [])
        row["sku_count"] = len(row["variants"])
        for field in ("on_hand", "reserved", "available"):
            row[field] = sum(variant[field] for variant in row["variants"])
    return {"items": records, "total": total, "page": page, "pages": pages}
