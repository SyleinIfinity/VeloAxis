"""Domain E (E01–E05) Voucher PostgreSQL repository refactored for ERD v7."""

from __future__ import annotations

from typing import Any
from uuid import UUID

from sqlalchemy import select, text
from sqlalchemy.orm import Session

from app.modules.vouchers.models import (
    CustomerVoucher,
    VoucherProgram,
    VoucherRelease,
)


def program(
    db: Session, program_id: UUID, *, lock: bool = False
) -> VoucherProgram | None:
    query = select(VoucherProgram).where(VoucherProgram.id == program_id)
    if lock:
        query = query.with_for_update().execution_options(populate_existing=True)
    return db.scalar(query)


def release(
    db: Session, release_id: UUID, *, lock: bool = False
) -> VoucherRelease | None:
    query = select(VoucherRelease).where(VoucherRelease.id == release_id)
    if lock:
        query = query.with_for_update().execution_options(populate_existing=True)
    return db.scalar(query)


def owned(db: Session, release_id: UUID, customer_id: UUID) -> CustomerVoucher | None:
    return db.scalar(
        select(CustomerVoucher).where(
            CustomerVoucher.release_id == release_id,
            CustomerVoucher.customer_id == customer_id,
        )
    )


def scope_items(db: Session, scope_type: str, ids: list[str]) -> list[dict[str, Any]]:
    if scope_type == "ALL":
        return []
    queries = {
        "CATEGORY": "SELECT id, name FROM categories WHERE id = ANY(:ids)",
        "PRODUCT": "SELECT id, name FROM products WHERE id = ANY(:ids)",
        "VARIANT": (
            "SELECT v.id, p.name || ' · ' || v.sku AS name "
            "FROM product_variants v JOIN products p ON p.id = v.product_id "
            "WHERE v.id = ANY(:ids)"
        ),
    }
    return [
        dict(row)
        for row in db.execute(text(queries[scope_type]), {"ids": ids}).mappings()
    ]


def basket(db: Session, ids: list[str]) -> list[dict[str, Any]]:
    return [
        dict(row)
        for row in db.execute(
            text(
                """
                SELECT v.id, v.product_id AS product, p.category_id AS category, v.list_price
                FROM product_variants v
                JOIN products p ON p.id = v.product_id
                JOIN categories c ON c.id = p.category_id
                WHERE v.id = ANY(:ids)
                  AND v.status = 'ACTIVE'
                  AND p.status = 'ACTIVE'
                  AND c.is_active
                """
            ),
            {"ids": ids},
        ).mappings()
    ]


def audience(db: Session, filters: dict[str, Any]) -> list[dict[str, Any]]:
    """Completed customer orders with settled payment (strictly A01 ACTIVE verified customers)."""
    return [
        dict(row)
        for row in db.execute(
            text(
                """
                SELECT c.id, c.customer_code, c.full_name AS name, c.email,
                       count(*) AS completed_orders,
                       sum(o.total_amount) AS total_spent
                FROM customers c
                JOIN orders o ON o.customer_id = c.id
                WHERE c.status = 'ACTIVE'
                  AND c.email_verified_at IS NOT NULL
                  AND c.email IS NOT NULL
                  AND o.status = 'COMPLETED'
                  AND o.created_at >= :starts_at
                  AND o.created_at < :ends_at
                  AND (
                      o.payment_method = 'COD'
                      OR EXISTS (
                          SELECT 1 FROM payments p
                          WHERE p.order_id = o.id
                            AND p.status = 'SUCCEEDED'
                            AND p.paid_at IS NOT NULL
                            AND p.paid_amount = o.total_amount
                      )
                  )
                GROUP BY c.id
                HAVING count(*) >= :min_completed_orders
                   AND sum(o.total_amount) >= :min_total_spent
                ORDER BY sum(o.total_amount) DESC, c.id
                """
            ),
            filters,
        ).mappings()
    ]


def public_scope(db: Session, scope: dict[str, Any]) -> dict[str, Any]:
    kind = scope.get("scope_type", "ALL")
    conditions = {
        "CATEGORY": "SELECT id, name FROM categories WHERE is_active AND id = ANY(:ids)",
        "PRODUCT": (
            "SELECT p.id, p.name FROM products p "
            "JOIN categories c ON c.id = p.category_id "
            "WHERE p.status = 'ACTIVE' AND c.is_active AND p.id = ANY(:ids)"
        ),
        "VARIANT": (
            "SELECT v.id, p.name || ' · ' || v.sku AS name "
            "FROM product_variants v "
            "JOIN products p ON p.id = v.product_id "
            "JOIN categories c ON c.id = p.category_id "
            "WHERE v.status = 'ACTIVE' AND p.status = 'ACTIVE' AND c.is_active AND v.id = ANY(:ids)"
        ),
    }
    if kind == "ALL":
        return {"scope_type": "ALL", "scope_ids": [], "items": []}
    ids = scope.get("scope_ids") or []
    items = [
        dict(row) for row in db.execute(text(conditions[kind]), {"ids": ids}).mappings()
    ]
    return {"scope_type": kind, "scope_ids": [r["id"] for r in items], "items": items}


def applicable_variants(
    db: Session, scope: dict[str, Any]
) -> tuple[list[dict[str, Any]], int]:
    column = {
        "CATEGORY": "p.category_id",
        "PRODUCT": "p.id",
        "VARIANT": "v.id",
    }.get(scope.get("scope_type", "ALL"))
    condition = f"AND {column} = ANY(:ids)" if column else ""
    rows = (
        db.execute(
            text(
                f"""
                SELECT v.id, p.name || ' · ' || v.sku AS name, count(*) OVER () AS total
                FROM product_variants v
                JOIN products p ON p.id = v.product_id
                JOIN categories c ON c.id = p.category_id
                WHERE v.status = 'ACTIVE'
                  AND p.status = 'ACTIVE'
                  AND c.is_active
                  {condition}
                ORDER BY p.name, v.id
                LIMIT 100
                """
            ),
            {"ids": scope.get("scope_ids") or []},
        )
        .mappings()
        .all()
    )
    return (
        [{"id": r["id"], "name": r["name"]} for r in rows],
        int(rows[0]["total"]) if rows else 0,
    )


def public_catalog_matches(
    db: Session, release_id: UUID | None, customer_id: UUID | None = None
) -> dict[str, list[UUID]]:
    rows = db.execute(
        text(
            """
            SELECT v.id AS variant_id, r.id AS release_id
            FROM voucher_releases r
            CROSS JOIN product_variants v
            JOIN products p ON p.id = v.product_id
            JOIN categories c ON c.id = p.category_id
            WHERE r.starts_at <= now()
              AND now() < r.ends_at
              AND (
                  (r.channel = 'PUBLIC' AND r.status IN ('ACTIVE', 'SCHEDULED') AND r.issued_count < r.quota)
                  OR (
                      CAST(:release_id AS uuid) IS NOT NULL
                      AND r.status IN ('ACTIVE', 'SCHEDULED', 'PAUSED')
                      AND EXISTS (
                          SELECT 1 FROM customer_vouchers cv
                          WHERE cv.release_id = r.id
                            AND cv.customer_id = CAST(:customer_id AS uuid)
                            AND cv.status = 'AVAILABLE'
                            AND cv.expires_at > now()
                      )
                  )
              )
              AND (CAST(:release_id AS uuid) IS NULL OR r.id = CAST(:release_id AS uuid))
              AND v.status = 'ACTIVE'
              AND p.status = 'ACTIVE'
              AND c.is_active
              AND (
                  r.scope_snapshot->>'scope_type' = 'ALL'
                  OR (r.scope_snapshot->>'scope_type' = 'CATEGORY' AND (r.scope_snapshot->'scope_ids') ? p.category_id)
                  OR (r.scope_snapshot->>'scope_type' = 'PRODUCT' AND (r.scope_snapshot->'scope_ids') ? p.id)
                  OR (r.scope_snapshot->>'scope_type' = 'VARIANT' AND (r.scope_snapshot->'scope_ids') ? v.id)
              )
            ORDER BY v.id, r.ends_at, r.id
            """
        ),
        {"release_id": release_id, "customer_id": customer_id},
    ).mappings()
    matches: dict[str, list[UUID]] = {}
    for row in rows:
        matches.setdefault(row["variant_id"], []).append(row["release_id"])
    return matches
