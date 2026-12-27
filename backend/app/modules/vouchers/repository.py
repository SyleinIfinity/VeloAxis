"""Persistence only. No commits; services own transactions."""

from uuid import UUID

from sqlalchemy import select, text
from sqlalchemy.orm import Session

from app.modules.vouchers.models import UserVoucher, VoucherProgram, VoucherRelease


def release(
    db: Session, release_id: UUID, *, lock: bool = False
) -> VoucherRelease | None:
    query = select(VoucherRelease).where(VoucherRelease.id == release_id)
    return db.scalar(
        query.with_for_update().execution_options(populate_existing=True)
        if lock
        else query
    )


def program(
    db: Session, program_id: UUID, *, lock: bool = False
) -> VoucherProgram | None:
    query = select(VoucherProgram).where(VoucherProgram.id == program_id)
    return db.scalar(
        query.with_for_update().execution_options(populate_existing=True)
        if lock
        else query
    )


def owned(db: Session, release_id: UUID, customer_id: UUID) -> UserVoucher | None:
    return db.scalar(
        select(UserVoucher).where(
            UserVoucher.release_id == release_id, UserVoucher.customer_id == customer_id
        )
    )


def scope_items(db: Session, kind: str, ids: list[str]) -> list[dict[str, str]]:
    queries = {
        "CATEGORY": "SELECT id, name FROM categories WHERE id = ANY(:ids)",
        "PRODUCT": "SELECT id, name FROM products WHERE id = ANY(:ids)",
        "VARIANT": "SELECT v.id, p.name || ' · ' || v.sku AS name FROM product_variants v JOIN products p ON p.id=v.product WHERE v.id = ANY(:ids)",
    }
    if kind == "ALL":
        return []
    return [dict(r) for r in db.execute(text(queries[kind]), {"ids": ids}).mappings()]


def basket(db: Session, ids: list[str]) -> list[dict]:
    return [
        dict(r)
        for r in db.execute(
            text("""
        SELECT v.id, v.product, p.category, v.list_price
        FROM product_variants v JOIN products p ON p.id=v.product
        JOIN categories c ON c.id=p.category
        WHERE v.id=ANY(:ids) AND v.status='ACTIVE'
          AND p.status='ACTIVE' AND c.is_active
    """),
            {"ids": ids},
        ).mappings()
    ]


def audience(db: Session, filters: dict) -> list[dict]:
    # Mock/test Stripe orders never qualify as real purchasing history. COD must
    # also have a recorded successful collection; completed alone is insufficient.
    return [
        dict(r)
        for r in db.execute(
            text("""
        SELECT u.id, u.name, u.email, count(*) AS completed_orders,
               sum(o.total) AS total_spent
        FROM users u JOIN orders o ON o.owner=u.id
        WHERE u.verified AND u.email IS NOT NULL AND NOT u.admin AND u.role <> 'STAFF'
          AND o.state='completed' AND o.created >= :starts_at AND o.created < :ends_at
          AND o.payment_method='cod'
          AND EXISTS (SELECT 1 FROM payments p WHERE p.order_id=o.id
                      AND p.status IN ('paid','succeeded') AND p.paid_at IS NOT NULL
                      AND p.amount=o.total)
        GROUP BY u.id HAVING count(*) >= :min_completed_orders
          AND sum(o.total) >= :min_total_spent
        ORDER BY sum(o.total) DESC, u.id
    """),
            filters,
        ).mappings()
    ]


def public_scope(db: Session, scope: dict) -> dict:
    kind = scope["scope_type"]
    conditions = {
        "CATEGORY": "SELECT id, name FROM categories WHERE is_active AND id=ANY(:ids)",
        "PRODUCT": "SELECT p.id,p.name FROM products p JOIN categories c ON c.id=p.category WHERE p.status='ACTIVE' AND c.is_active AND p.id=ANY(:ids)",
        "VARIANT": "SELECT v.id,p.name || ' · ' || v.sku AS name FROM product_variants v JOIN products p ON p.id=v.product JOIN categories c ON c.id=p.category WHERE v.status='ACTIVE' AND p.status='ACTIVE' AND c.is_active AND v.id=ANY(:ids)",
    }
    if kind == "ALL":
        return scope
    items = [
        dict(r)
        for r in db.execute(
            text(conditions[kind]), {"ids": scope["scope_ids"]}
        ).mappings()
    ]
    return {"scope_type": kind, "scope_ids": [r["id"] for r in items], "items": items}


def applicable_variants(db: Session, scope: dict) -> tuple[list[dict], int]:
    column = {"CATEGORY": "p.category", "PRODUCT": "p.id", "VARIANT": "v.id"}.get(
        scope["scope_type"]
    )
    condition = f"AND {column}=ANY(:ids)" if column else ""
    # Column names above are a closed allowlist, never user SQL.
    rows = (
        db.execute(
            text(f"""
        SELECT v.id, p.name || ' · ' || v.sku AS name, count(*) OVER () AS total
        FROM product_variants v JOIN products p ON p.id=v.product
        JOIN categories c ON c.id=p.category
        WHERE v.status='ACTIVE' AND p.status='ACTIVE' AND c.is_active {condition}
        ORDER BY p.name,v.id LIMIT 100
    """),
            {"ids": scope["scope_ids"]},
        )
        .mappings()
        .all()
    )
    return [{"id": r["id"], "name": r["name"]} for r in rows], rows[0][
        "total"
    ] if rows else 0


def public_catalog_matches(
    db: Session, release_id: UUID | None, customer_id: UUID | None = None
) -> dict[str, list[UUID]]:
    rows = db.execute(
        text("""
        SELECT v.id AS variant_id, r.id AS release_id
        FROM voucher_releases r CROSS JOIN product_variants v
        JOIN products p ON p.id=v.product JOIN categories c ON c.id=p.category
        WHERE r.starts_at <= now() AND now() < r.ends_at
          AND ((r.channel='PUBLIC' AND r.status IN ('ACTIVE','SCHEDULED') AND r.issued_count < r.quota)
            OR (CAST(:release_id AS uuid) IS NOT NULL AND r.status IN ('ACTIVE','SCHEDULED','PAUSED')
                AND EXISTS (SELECT 1 FROM user_vouchers uv WHERE uv.release_id=r.id
                    AND uv.customer_id=CAST(:customer_id AS uuid)
                    AND uv.status='AVAILABLE' AND uv.expires_at > now())))
          AND (CAST(:release_id AS uuid) IS NULL OR r.id=CAST(:release_id AS uuid))
          AND v.status='ACTIVE' AND p.status='ACTIVE' AND c.is_active
          AND (r.scope_snapshot->>'scope_type'='ALL'
            OR (r.scope_snapshot->>'scope_type'='CATEGORY' AND (r.scope_snapshot->'scope_ids') ? p.category)
            OR (r.scope_snapshot->>'scope_type'='PRODUCT' AND (r.scope_snapshot->'scope_ids') ? p.id)
            OR (r.scope_snapshot->>'scope_type'='VARIANT' AND (r.scope_snapshot->'scope_ids') ? v.id))
        ORDER BY v.id,r.ends_at,r.id
    """),
        {"release_id": release_id, "customer_id": customer_id},
    ).mappings()
    matches: dict[str, list[UUID]] = {}
    for row in rows:
        matches.setdefault(row["variant_id"], []).append(row["release_id"])
    return matches
