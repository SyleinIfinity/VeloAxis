from collections.abc import Mapping
from typing import Any
from uuid import UUID

from sqlalchemy import text
from sqlalchemy.orm import Session


def lock_owner(db: Session, owner: UUID) -> None:
    db.execute(
        text("SELECT id FROM customers WHERE id = :owner FOR UPDATE"), {"owner": owner}
    )


def addresses(db: Session, owner: UUID) -> list[Mapping[str, Any]]:
    return list(
        db.execute(
            text(
                "SELECT * FROM customer_addresses WHERE customer_id = :owner "
                "ORDER BY is_default DESC, created_at DESC, id DESC"
            ),
            {"owner": owner},
        ).mappings()
    )


def address(db: Session, owner: UUID, address_id: UUID) -> Mapping[str, Any] | None:
    return (
        db.execute(
            text(
                "SELECT * FROM customer_addresses WHERE customer_id = :owner AND id = :id"
            ),
            {"owner": owner, "id": address_id},
        )
        .mappings()
        .first()
    )


def save_address(db: Session, values: dict[str, Any], *, creating: bool) -> UUID:
    sql = (
        """
        INSERT INTO customer_addresses (
            customer_id, recipient_name, recipient_phone,
            province_code, province_name, ward_code, ward_name,
            address_line, is_default
        )
        VALUES (
            :owner, :recipient_name, :recipient_phone,
            :province_code, :province_name, :ward_code, :ward_name,
            :address_line, :is_default
        )
        RETURNING id
        """
        if creating
        else """
        UPDATE customer_addresses
        SET recipient_name = :recipient_name,
            recipient_phone = :recipient_phone,
            province_code = :province_code,
            province_name = :province_name,
            ward_code = :ward_code,
            ward_name = :ward_name,
            address_line = :address_line,
            updated_at = now()
        WHERE id = :id AND customer_id = :owner
        RETURNING id
        """
    )
    return db.execute(text(sql), values).scalar_one()


def set_default(db: Session, owner: UUID, address_id: UUID) -> None:
    db.execute(
        text(
            "UPDATE customer_addresses SET is_default = false, updated_at = now() "
            "WHERE customer_id = :owner AND is_default"
        ),
        {"owner": owner},
    )
    db.execute(
        text(
            "UPDATE customer_addresses SET is_default = true, updated_at = now() "
            "WHERE customer_id = :owner AND id = :id"
        ),
        {"owner": owner, "id": address_id},
    )


def delete_address(db: Session, owner: UUID, address_id: UUID) -> None:
    db.execute(
        text("DELETE FROM customer_addresses WHERE customer_id = :owner AND id = :id"),
        {"owner": owner, "id": address_id},
    )


def favorites(db: Session, owner: UUID) -> list[Mapping[str, Any]]:
    return list(
        db.execute(
            text("""
        SELECT
            v.id AS variant_id,
            v.sku AS sku,
            p.slug AS product_slug,
            p.name AS product_name,
            COALESCE(v.color, '') AS color,
            COALESCE(v.size, '') AS size,
            COALESCE(
                (
                    SELECT '/api/v1/media/' || pi.asset_id::text || '/raw'
                    FROM product_images pi
                    WHERE pi.product_id = p.id
                      AND (pi.variant_id = v.id OR pi.variant_id IS NULL)
                    ORDER BY (pi.variant_id = v.id) DESC, pi.is_primary DESC, pi.sort_order ASC
                    LIMIT 1
                ),
                ''
            ) AS image,
            v.list_price AS unit_price,
            v.list_price AS list_price,
            (COALESCE(i.on_hand, 0) - COALESCE(i.reserved, 0) > 0) AS in_stock
        FROM favorites f
        JOIN product_variants v ON v.id = f.variant_id
        JOIN products p ON p.id = v.product_id
        LEFT JOIN inventories i ON i.variant_id = v.id
        WHERE f.customer_id = :owner
          AND p.status = 'ACTIVE'
          AND v.status = 'ACTIVE'
        ORDER BY f.created_at DESC, f.variant_id
    """),
            {"owner": owner},
        ).mappings()
    )


def variant_exists(db: Session, variant_id: str) -> bool:
    return bool(
        db.execute(
            text(
                "SELECT EXISTS(SELECT 1 FROM product_variants WHERE id = :vid AND status = 'ACTIVE')"
            ),
            {"vid": variant_id},
        ).scalar_one()
    )


def favorite(db: Session, owner: UUID, variant_id: str, *, saving: bool) -> None:
    sql = (
        "INSERT INTO favorites(customer_id, variant_id) VALUES (:owner, :vid) ON CONFLICT DO NOTHING"
        if saving
        else "DELETE FROM favorites WHERE customer_id = :owner AND variant_id = :vid"
    )
    db.execute(text(sql), {"owner": owner, "vid": variant_id})
