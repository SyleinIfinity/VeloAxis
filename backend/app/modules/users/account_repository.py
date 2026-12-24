from collections.abc import Mapping
from typing import Any
from uuid import UUID

from sqlalchemy import text
from sqlalchemy.orm import Session


def lock_owner(db: Session, owner: UUID) -> None:
    db.execute(
        text("SELECT id FROM users WHERE id = :owner FOR UPDATE"), {"owner": owner}
    )


def addresses(db: Session, owner: UUID) -> list[Mapping[str, Any]]:
    return list(
        db.execute(
            text(
                "SELECT * FROM user_addresses WHERE owner=:owner "
                "ORDER BY is_default DESC, created DESC, id DESC"
            ),
            {"owner": owner},
        ).mappings()
    )


def address(db: Session, owner: UUID, address_id: UUID) -> Mapping[str, Any] | None:
    return (
        db.execute(
            text("SELECT * FROM user_addresses WHERE owner=:owner AND id=:id"),
            {"owner": owner, "id": address_id},
        )
        .mappings()
        .first()
    )


def save_address(db: Session, values: dict[str, Any], *, creating: bool) -> UUID:
    sql = (
        "INSERT INTO user_addresses (owner,address,address_line,province_code,ward_code,is_default) "
        "VALUES (:owner,:address,:address_line,:province_code,:ward_code,:is_default) RETURNING id"
        if creating
        else "UPDATE user_addresses SET address=:address,address_line=:address_line,"
        "province_code=:province_code,ward_code=:ward_code WHERE id=:id AND owner=:owner RETURNING id"
    )
    return db.execute(text(sql), values).scalar_one()


def set_default(db: Session, owner: UUID, address_id: UUID) -> None:
    db.execute(
        text(
            "UPDATE user_addresses SET is_default=false WHERE owner=:owner AND is_default"
        ),
        {"owner": owner},
    )
    db.execute(
        text("UPDATE user_addresses SET is_default=true WHERE owner=:owner AND id=:id"),
        {"owner": owner, "id": address_id},
    )


def delete_address(db: Session, owner: UUID, address_id: UUID) -> None:
    db.execute(
        text("DELETE FROM user_addresses WHERE owner=:owner AND id=:id"),
        {"owner": owner, "id": address_id},
    )


def favorites(db: Session, owner: UUID) -> list[Mapping[str, Any]]:
    return list(
        db.execute(
            text("""
        SELECT v.id variant_id,p.id product_slug,p.name product_name,v.color,v.size,
          v.image,v.price unit_price,v.original list_price,
          (COALESCE(i.stock,0) - COALESCE((
            SELECT SUM(oi.qty) FROM inventory_reservations r
            JOIN order_items oi ON oi.order_id=r.order_id AND oi.sku=r.sku
            WHERE r.sku=v.id AND r.state='held'
          ),0) > 0) in_stock
        FROM favorites f JOIN product_variants v ON v.id=f.sku
        JOIN products p ON p.id=v.product LEFT JOIN inventories i ON i.id=v.id
        WHERE f.owner=:owner ORDER BY f.created DESC,f.sku
    """),
            {"owner": owner},
        ).mappings()
    )


def variant_exists(db: Session, sku: str) -> bool:
    return bool(
        db.execute(
            text("SELECT EXISTS(SELECT 1 FROM product_variants WHERE id=:sku)"),
            {"sku": sku},
        ).scalar_one()
    )


def favorite(db: Session, owner: UUID, sku: str, *, saving: bool) -> None:
    sql = (
        "INSERT INTO favorites(owner,sku) VALUES (:owner,:sku) ON CONFLICT DO NOTHING"
        if saving
        else "DELETE FROM favorites WHERE owner=:owner AND sku=:sku"
    )
    db.execute(text(sql), {"owner": owner, "sku": sku})
