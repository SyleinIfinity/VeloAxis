from __future__ import annotations

import hashlib
import json
from datetime import UTC, datetime, timedelta
from typing import Any
from uuid import UUID

from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.modules.catalog.models import Product, ProductImage, ProductVariant
from app.modules.checkout.schemas import (
    CheckoutQuoteRequest,
    CheckoutQuoteResponse,
    CreateOrderRequest,
    QuoteLineDTO,
)
from app.modules.inventory import reservations
from app.modules.inventory.models import Inventory
from app.modules.orders.models import (
    Order,
    OrderItem,
    OrderStatusHistory,
)
from app.modules.orders.repository import build_order_dto
from app.modules.orders.schemas import OrderDTO
from app.modules.pricing.service import total_vnd
from app.modules.users.models import Customer
from app.modules.vouchers import service as voucher_service
from app.modules.vouchers.service import QuoteLineInput

PAYMENT_DEADLINE_MINUTES = 35
STRIPE_MIN_VND = 15_000
STRIPE_MAX_VND = 99_999_999


def _primary_image_for_variant(
    db: Session, product_id: str, variant_id: str
) -> tuple[UUID | None, str]:
    imgs = list(
        db.scalars(
            select(ProductImage)
            .where(ProductImage.product_id == product_id)
            .order_by(ProductImage.is_primary.desc(), ProductImage.sort_order.asc())
        )
    )
    for img in imgs:
        if img.variant_id == variant_id:
            return img.asset_id, f"/api/v1/media/{img.asset_id}/raw"
    if imgs:
        return imgs[0].asset_id, f"/api/v1/media/{imgs[0].asset_id}/raw"
    return None, ""


def compute_quote(
    db: Session, customer: Customer, payload: CheckoutQuoteRequest
) -> CheckoutQuoteResponse:
    merged: dict[str, int] = {}
    for item in payload.items:
        merged[item.variant_id] = merged.get(item.variant_id, 0) + item.quantity

    quote_lines: list[QuoteLineDTO] = []
    voucher_lines: list[QuoteLineInput] = []
    for vid, qty in merged.items():
        if qty > 50:
            raise HTTPException(422, "INVALID_ORDER_LINE")
        v = db.get(ProductVariant, vid)
        if v is None or v.status != "ACTIVE":
            raise HTTPException(409, f"PRODUCT_UNAVAILABLE:{vid}")
        p = db.get(Product, v.product_id)
        if p is None or p.status != "ACTIVE":
            raise HTTPException(409, f"PRODUCT_UNAVAILABLE:{vid}")
        inv = db.get(Inventory, v.id)
        available = (inv.on_hand - inv.reserved) if inv else 0
        _, img_url = _primary_image_for_variant(db, p.id, v.id)
        quote_lines.append(
            QuoteLineDTO(
                variant_id=v.id,
                sku=v.sku,
                product_id=p.id,
                product_slug=p.slug,
                product_name=p.name,
                color=v.color,
                size=v.size,
                image=img_url,
                unit_list_price=v.list_price,
                quantity=qty,
                line_total=v.list_price * qty,
                in_stock=available >= qty,
            )
        )
        voucher_lines.append(
            QuoteLineInput(
                variant_id=v.id,
                product_id=p.id,
                category_id=p.category_id,
                unit_list_price=v.list_price,
                quantity=qty,
            )
        )

    subtotal = sum(line.line_total for line in quote_lines)
    shipping_fee = 0
    discount_amount = 0
    eligible_subtotal = subtotal
    voucher_applied = False
    voucher_reason: str | None = None
    voucher_reason_code: str | None = None

    if payload.voucher_id is not None:
        ev = voucher_service.evaluate_voucher_discount(
            db,
            customer_id=customer.id,
            voucher_id=payload.voucher_id,
            lines=voucher_lines,
        )
        eligible_subtotal = ev.eligible_subtotal
        if ev.eligible:
            discount_amount = ev.discount_amount
            voucher_applied = True
        else:
            voucher_reason = ev.reason
            voucher_reason_code = ev.reason_code

    total = total_vnd(subtotal, discount_amount, shipping_fee)
    return CheckoutQuoteResponse(
        lines=quote_lines,
        eligible_subtotal=eligible_subtotal,
        subtotal=subtotal,
        discount_amount=discount_amount,
        shipping_fee=shipping_fee,
        total=total,
        currency="VND",
        voucher_applied=voucher_applied,
        voucher_reason=voucher_reason,
        voucher_reason_code=voucher_reason_code,
    )


def create_order(
    db: Session,
    *,
    customer: Customer,
    payload: CreateOrderRequest,
    idempotency_key: str,
) -> OrderDTO:
    req_hash = hashlib.sha256(
        json.dumps(payload.model_dump(mode="json"), sort_keys=True).encode("utf-8")
    ).hexdigest()

    # Serialize duplicate requests before examining the unique customer/key pair.
    active = db.get(Customer, customer.id, with_for_update=True, populate_existing=True)
    if not active or active.status != "ACTIVE":
        raise HTTPException(403, "CUSTOMER_INACTIVE")
    existing = db.scalars(
        select(Order).where(
            Order.customer_id == customer.id,
            Order.idempotency_key == idempotency_key,
        )
    ).first()
    if existing is not None:
        if existing.request_hash != req_hash:
            raise HTTPException(
                409, "Idempotency-Key đã được dùng cho một yêu cầu đặt hàng khác."
            )
        return build_order_dto(db, existing)

    merged: dict[str, tuple[int, int | None]] = {}
    for item in payload.items:
        prev_qty, prev_price = merged.get(
            item.variant_id, (0, item.expected_unit_price)
        )
        if prev_price != item.expected_unit_price or prev_qty + item.quantity > 50:
            raise HTTPException(422, "INVALID_ORDER_LINE")
        merged[item.variant_id] = (prev_qty + item.quantity, prev_price)

    sorted_vids = sorted(merged.keys())
    now = datetime.now(UTC)
    method = payload.payment_method.upper()
    deadline = (
        now + timedelta(minutes=PAYMENT_DEADLINE_MINUTES)
        if method == "STRIPE"
        else now + timedelta(days=7)
    )

    resolved_items: list[tuple[ProductVariant, Product, int, UUID | None, str]] = []
    voucher_lines: list[QuoteLineInput] = []
    # Lock inventories in sorted order to avoid deadlocks
    for vid in sorted_vids:
        qty, expected_price = merged[vid]
        v = db.get(ProductVariant, vid)
        if v is None or v.status != "ACTIVE":
            raise HTTPException(409, "PRODUCT_UNAVAILABLE")
        p = db.get(Product, v.product_id)
        if p is None or p.status != "ACTIVE":
            raise HTTPException(409, "PRODUCT_UNAVAILABLE")
        if expected_price is not None and v.list_price != expected_price:
            raise HTTPException(409, "PRICE_CHANGED")
        inv = db.scalar(
            select(Inventory).where(Inventory.variant_id == v.id).with_for_update()
        )
        if inv is None or (inv.on_hand - inv.reserved) < qty:
            raise HTTPException(409, "OUT_OF_STOCK")
        asset_id, img_url = _primary_image_for_variant(db, p.id, v.id)
        resolved_items.append((v, p, qty, asset_id, img_url))
        voucher_lines.append(
            QuoteLineInput(
                variant_id=v.id,
                product_id=p.id,
                category_id=p.category_id,
                unit_list_price=v.list_price,
                quantity=qty,
            )
        )

    subtotal = sum(v.list_price * qty for v, _, qty, _, _ in resolved_items)
    shipping_fee = 0
    discount_amount = 0
    voucher_snapshot: dict[str, Any] | None = None

    if payload.voucher_id is not None:
        ev = voucher_service.evaluate_voucher_discount(
            db,
            customer_id=customer.id,
            voucher_id=payload.voucher_id,
            lines=voucher_lines,
        )
        if not ev.eligible or ev.snapshot is None:
            raise HTTPException(409, ev.reason_code or "VOUCHER_UNAVAILABLE")
        discount_amount = ev.discount_amount
        voucher_snapshot = ev.snapshot

    if (
        payload.expected_discount_amount is not None
        and discount_amount != payload.expected_discount_amount
    ):
        raise HTTPException(409, "PRICE_CHANGED")

    total = total_vnd(subtotal, discount_amount, shipping_fee)
    if payload.expected_total is not None and total != payload.expected_total:
        raise HTTPException(409, "PRICE_CHANGED")
    if method == "STRIPE" and (total < STRIPE_MIN_VND or total > STRIPE_MAX_VND):
        raise HTTPException(
            422,
            f"Tổng thanh toán Stripe VND phải nằm trong khoảng {STRIPE_MIN_VND:,} ₫ – {STRIPE_MAX_VND:,} ₫.",
        )

    customer_email = (
        payload.recipient.email or customer.email or ""
    ).strip().lower() or "no-email@veloaxis.local"
    initial_status = "PENDING_PAYMENT" if method == "STRIPE" else "CONFIRMED"

    order = Order(
        customer_id=customer.id,
        status=initial_status,
        customer_name=payload.recipient.full_name.strip(),
        customer_phone=payload.recipient.phone.strip(),
        customer_email=customer_email,
        shipping_address=payload.shipping_address.model_dump(),
        payment_method=method,
        subtotal_amount=subtotal,
        discount_amount=discount_amount,
        shipping_fee=shipping_fee,
        total_amount=total,
        currency="VND",
        voucher_snapshot=voucher_snapshot,
        idempotency_key=idempotency_key,
        request_hash=req_hash,
        payment_deadline=deadline,
    )
    db.add(order)
    db.flush()

    if payload.voucher_id is not None:
        held_discount, held_snap = voucher_service.hold_voucher_for_order(
            db,
            customer_id=customer.id,
            voucher_id=payload.voucher_id,
            order_id=order.id,
            lines=voucher_lines,
        )
        if held_discount != discount_amount:
            raise HTTPException(409, "PRICE_CHANGED")
        order.discount_amount = held_discount
        order.voucher_snapshot = held_snap
        order.total_amount = total_vnd(
            order.subtotal_amount, held_discount, order.shipping_fee
        )

    for v, p, qty, asset_id, img_url in resolved_items:
        db.add(
            OrderItem(
                order_id=order.id,
                variant_id=v.id,
                sku=v.sku,
                product_name=p.name,
                variant_snapshot={
                    "product_id": p.id,
                    "product_code": p.product_code,
                    "product_slug": p.slug,
                    "color": v.color,
                    "size": v.size,
                    "option_values": v.option_values,
                    "image": img_url,
                },
                image_asset_id=asset_id,
                unit_price=v.list_price,
                quantity=qty,
            )
        )
        db.flush()
        reservations.reserve(db, order, v, qty, deadline, now)

    db.add(
        OrderStatusHistory(
            order_id=order.id,
            actor_type="CUSTOMER",
            internal_account_id=None,
            customer_id=customer.id,
            from_status=None,
            to_status=initial_status,
            reason="Khách hàng tạo đơn hàng",
            created_at=now,
        )
    )
    db.commit()
    db.refresh(order)
    return build_order_dto(db, order)
