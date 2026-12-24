import unicodedata
from collections.abc import Mapping
from typing import Any
from uuid import UUID

from sqlalchemy import text
from sqlalchemy.orm import Session

from app.modules.orders.schemas import OrderStatus

_ACCENTS = "àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ"
_PLAIN = "".join(
    c
    for c in unicodedata.normalize("NFD", _ACCENTS.replace("đ", "d"))
    if unicodedata.category(c) != "Mn"
)
_STATES: dict[OrderStatus, list[str]] = {
    "PENDING_PAYMENT": ["pending"],
    "CONFIRMED": ["paid", "confirmed"],
    "PREPARING": ["paid", "confirmed"],
    "SHIPPING": ["shipping"],
    "COMPLETED": ["completed"],
    "CANCELLED": ["cancelled", "expired"],
    "EXPIRED": ["expired"],
}


def search_key(value: str) -> str:
    return "".join(
        c
        for c in unicodedata.normalize("NFD", value.lower().replace("đ", "d"))
        if unicodedata.category(c) != "Mn"
    )


def list_orders(
    db: Session,
    owner: UUID,
    status: OrderStatus | None,
    q: str,
    page: int,
    page_size: int,
) -> tuple[list[Mapping[str, Any]], int]:
    where = "o.owner=:owner"
    params: dict[str, Any] = {
        "owner": owner,
        "limit": page_size,
        "offset": (page - 1) * page_size,
    }
    if status:
        where += " AND o.state=ANY(:states)"
        params["states"] = _STATES[status]
    if q.strip():
        # POSITION treats %, _ and backslashes literally, unlike LIKE.
        where += """ AND (POSITION(:q IN LOWER('VA-' || LPAD(o.code::text,GREATEST(6,LENGTH(o.code::text)),'0'))) > 0
            OR EXISTS(SELECT 1 FROM order_items oi WHERE oi.order_id=o.id
            AND POSITION(:q IN translate(lower(normalize(oi.name,NFC)),:accents,:plain)) > 0))"""
        params.update(q=search_key(q.strip()), accents=_ACCENTS, plain=_PLAIN)
    total = db.execute(
        text(f"SELECT COUNT(*) FROM orders o WHERE {where}"), params
    ).scalar_one()
    rows = db.execute(
        text(
            f"SELECT o.* FROM orders o WHERE {where} ORDER BY o.created DESC,o.id DESC LIMIT :limit OFFSET :offset"
        ),
        params,
    ).mappings()
    return list(rows), total


def get_order(
    db: Session, owner: UUID, order_id: UUID, *, lock: bool = False
) -> Mapping[str, Any] | None:
    sql = "SELECT * FROM orders WHERE id=:id AND owner=:owner" + (
        " FOR UPDATE" if lock else ""
    )
    return db.execute(text(sql), {"id": order_id, "owner": owner}).mappings().first()


def items(db: Session, order_id: UUID) -> list[Mapping[str, Any]]:
    return list(
        db.execute(
            text("SELECT * FROM order_items WHERE order_id=:id ORDER BY sku"),
            {"id": order_id},
        ).mappings()
    )


def history(db: Session, order_id: UUID) -> list[Mapping[str, Any]]:
    return list(
        db.execute(
            text(
                "SELECT state,created FROM order_status_history WHERE order_id=:id ORDER BY created DESC,id DESC"
            ),
            {"id": order_id},
        ).mappings()
    )


def payment(
    db: Session, order_id: UUID, *, lock: bool = False
) -> Mapping[str, Any] | None:
    return (
        db.execute(
            text(
                "SELECT * FROM payments WHERE order_id=:id"
                + (" FOR UPDATE" if lock else "")
            ),
            {"id": order_id},
        )
        .mappings()
        .first()
    )


def reservations(db: Session, order_id: UUID) -> list[Mapping[str, Any]]:
    return list(
        db.execute(
            text(
                "SELECT sku,state FROM inventory_reservations WHERE order_id=:id ORDER BY sku FOR UPDATE"
            ),
            {"id": order_id},
        ).mappings()
    )


def has_sold_reservations(db: Session, order_id: UUID) -> bool:
    return bool(
        db.execute(
            text(
                "SELECT EXISTS(SELECT 1 FROM inventory_reservations "
                "WHERE order_id=:id AND state='sold')"
            ),
            {"id": order_id},
        ).scalar_one()
    )


def cancel(db: Session, order_id: UUID) -> None:
    params = {"id": order_id}
    db.execute(text("UPDATE orders SET state='cancelled' WHERE id=:id"), params)
    db.execute(
        text(
            "UPDATE inventory_reservations SET state='released' WHERE order_id=:id AND state='held'"
        ),
        params,
    )
    db.execute(
        text(
            "INSERT INTO order_status_history(order_id,state) VALUES (:id,'cancelled')"
        ),
        params,
    )
