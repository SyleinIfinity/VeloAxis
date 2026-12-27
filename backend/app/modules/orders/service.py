from collections.abc import Mapping
from datetime import UTC, datetime
from typing import Any
from uuid import UUID

from fastapi import HTTPException
from sqlalchemy.orm import Session

from app.modules.orders import repository as repo
from app.modules.orders.schemas import (
    OrderDTO,
    OrderHistoryDTO,
    OrderLineDTO,
    OrderPageDTO,
    OrderStatus,
    PaymentStatus,
    RecipientDTO,
    ShippingAddressDTO,
)

_STATUS: dict[str, OrderStatus] = {
    "pending": "PENDING_PAYMENT",
    "paid": "CONFIRMED",
    "confirmed": "CONFIRMED",
    "shipping": "SHIPPING",
    "completed": "COMPLETED",
    "cancelled": "CANCELLED",
    "expired": "EXPIRED",
}
_PAYMENT: dict[str, PaymentStatus] = {
    "creating": "CREATING",
    "pending": "PENDING",
    "processing": "PROCESSING",
    "succeeded": "SUCCEEDED",
    "paid": "SUCCEEDED",
    "failed": "FAILED",
    "expired": "EXPIRED",
    "cancelled": "CANCELLED",
    "review_required": "REVIEW_REQUIRED",
}


def safe_to_cancel(payment: Mapping[str, Any] | None) -> bool:
    # A recorded session/creating attempt needs provider inspection by checkout.
    if payment is None:
        return True
    state = payment["status"].lower()
    if payment["paid_at"] is not None:
        return False
    return state in {"expired", "cancelled"} or (
        state == "failed" and not payment["session_id"]
    )


def build_order(db: Session, row: Mapping[str, Any]) -> OrderDTO:
    payment = repo.payment(db, row["id"])
    payment_status = (
        _PAYMENT.get(payment["status"].lower(), "REVIEW_REQUIRED")
        if payment
        else "PENDING"
    )
    if payment and payment["paid_at"] and payment_status != "SUCCEEDED":
        payment_status = "REVIEW_REQUIRED"
    if payment_status == "FAILED" and payment and payment["session_id"]:
        # A failed attempt with a provider session may still be able to collect.
        payment_status = "REVIEW_REQUIRED"
    if payment_status == "PENDING" and payment and not payment["session_id"]:
        payment_status = "REVIEW_REQUIRED"
    lines = [
        OrderLineDTO(
            variant_id=i["sku"],
            sku=i["sku"],
            product_name=i["name"],
            product_slug=i["product"],
            color=i["color"],
            size=i["size"],
            image=i["image"],
            unit_price=i["price"],
            quantity=i["qty"],
            line_total=i["price"] * i["qty"],
        )
        for i in repo.items(db, row["id"])
    ]
    subtotal = sum(i.line_total for i in lines)
    eligible_state = row["state"] == "pending" or (
        row["payment_method"] == "cod" and row["state"] == "confirmed"
    )
    return OrderDTO(
        id=row["id"],
        number=f"VA-{row['code']:06d}",
        status=_STATUS[row["state"]],
        items=lines,
        subtotal=subtotal,
        shipping_fee=max(0, row["total"] - subtotal),
        total=row["total"],
        recipient=RecipientDTO(full_name=row["recipient"], phone=row["phone"]),
        shipping_address=ShippingAddressDTO(street_address=row["address"]),
        # Legacy orders have no email snapshot column; do not substitute today's profile.
        email="",
        created_at=row["created"],
        payment_deadline=row["expires"].isoformat() if row["expires"] else "",
        payment_method=row["payment_method"],
        stripe_mode=row["stripe_mode"],
        payment_status=payment_status,
        paid_at=payment["paid_at"] if payment else None,
        history=[
            OrderHistoryDTO(status=_STATUS[h["state"]], at=h["created"])
            for h in repo.history(db, row["id"])
        ],
        checkout_eligible=row["state"] == "pending"
        and row["payment_method"] == "stripe"
        and row["expires"] > datetime.now(UTC)
        and (payment is None or payment_status in {"PENDING", "FAILED"}),
        cancel_eligible=eligible_state
        and safe_to_cancel(payment)
        and not repo.has_sold_reservations(db, row["id"]),
    )


def list_orders(
    db: Session,
    owner: UUID,
    status: OrderStatus | None,
    q: str,
    page: int,
    page_size: int,
) -> OrderPageDTO:
    rows, total = repo.list_orders(db, owner, status, q, page, page_size)
    return OrderPageDTO(
        items=[build_order(db, r) for r in rows],
        page=page,
        page_size=page_size,
        total=total,
    )


def get_order(db: Session, owner: UUID, order_id: UUID) -> OrderDTO:
    row = repo.get_order(db, owner, order_id)
    if row is None:
        raise HTTPException(404, "Không tìm thấy đơn hàng.")
    return build_order(db, row)


def cancel_order(db: Session, owner: UUID, order_id: UUID) -> OrderDTO:
    row = repo.get_order(db, owner, order_id, lock=True)
    if row is None:
        raise HTTPException(404, "Không tìm thấy đơn hàng.")
    if row["state"] == "cancelled":
        result = build_order(db, row)
        db.commit()
        return result
    if row["state"] != "pending" and not (
        row["payment_method"] == "cod" and row["state"] == "confirmed"
    ):
        raise HTTPException(409, "Đơn hàng không còn đủ điều kiện hủy.")
    payment = repo.payment(db, order_id, lock=True)
    if not safe_to_cancel(payment):
        raise HTTPException(
            409, "Cần đối soát và đóng phiên thanh toán trước khi hủy đơn."
        )
    if any(r["state"] == "sold" for r in repo.reservations(db, order_id)):
        raise HTTPException(
            409, "Tồn kho đã ghi nhận bán; cần người phụ trách kiểm tra."
        )
    repo.cancel(db, order_id)
    from app.modules.vouchers.service import release_voucher_redemption

    release_voucher_redemption(db, order_id)
    result = get_order(db, owner, order_id)
    db.commit()
    return result
