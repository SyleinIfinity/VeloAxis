from __future__ import annotations

import hashlib
import json
from collections.abc import Callable
from datetime import UTC, datetime, timedelta
from typing import Any
from uuid import UUID

from fastapi import HTTPException
from pydantic import ValidationError
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.integrations.locations import Province
from app.modules.cart.service import CustomerCart
from app.modules.catalog.models import Product, ProductVariant
from app.modules.checkout.schemas import (
    CheckoutQuoteRequest,
    CheckoutQuoteResponse,
    CreateOrderRequest,
    QuoteLineDTO,
    RecipientInput,
    ShippingAddressInput,
)
from app.modules.inventory import reservations
from app.modules.orders.models import (
    Order,
    OrderItem,
    OrderStatusHistory,
)
from app.modules.orders.repository import build_order_dto
from app.modules.orders.schemas import OrderDTO
from app.modules.pricing.catalog import Sale, conflict, sale_items
from app.modules.pricing.service import total_vnd
from app.modules.users.account_service import require_address
from app.modules.users.models import Customer
from app.modules.users.phone import normalize_vn_phone
from app.modules.vouchers import service as voucher_service
from app.modules.vouchers.service import QuoteLineInput

PAYMENT_DEADLINE_MINUTES = 35
STRIPE_MIN_VND = 15_000
STRIPE_MAX_VND = 99_999_999


def _recipient_phone(value: str) -> str:
    try:
        return normalize_vn_phone(value)
    except ValueError:
        raise HTTPException(422, "INVALID_RECIPIENT_PHONE") from None


def _delivery(
    db: Session,
    customer: Customer,
    payload: CheckoutQuoteRequest,
    directory: list[Province],
) -> tuple[RecipientInput | None, ShippingAddressInput | None]:
    address = payload.shipping_address
    recipient = payload.recipient if isinstance(payload, CreateOrderRequest) else None
    if payload.address_id:
        row = require_address(db, customer.id, payload.address_id)
        try:
            address = ShippingAddressInput(
                province_code=row["province_code"],
                ward_code=row["ward_code"],
                street_address=row["address_line"],
            )
            recipient = RecipientInput(
                full_name=row["recipient_name"] or customer.full_name or "",
                phone=row["recipient_phone"] or customer.phone or "",
            )
        except ValidationError:
            raise HTTPException(422, "INVALID_SAVED_ADDRESS") from None
    if recipient:
        recipient = recipient.model_copy(
            update={"phone": _recipient_phone(recipient.phone)}
        )
    if address:
        province = next((p for p in directory if p.code == address.province_code), None)
        ward = (
            next((w for w in province.wards if w.code == address.ward_code), None)
            if province
            else None
        )
        if not province or not ward:
            raise HTTPException(422, "INVALID_LOCATION")
        address = address.model_copy(
            update={"province_name": province.name, "ward_name": ward.name}
        )
    return recipient, address


def _address_version(
    customer_id: UUID,
    address_id: UUID | None,
    recipient: RecipientInput | None,
    address: ShippingAddressInput | None,
) -> str | None:
    if address_id is None:
        return None
    assert recipient and address
    # Include profile fallbacks and resolved location names, not unrelated changes
    # such as making another address the default.
    snapshot = [
        str(customer_id),
        str(address_id),
        recipient.model_dump(),
        address.model_dump(),
    ]
    return hashlib.sha256(json.dumps(snapshot, sort_keys=True).encode()).hexdigest()


def _resolve(
    db: Session, customer: Customer, payload: CheckoutQuoteRequest, *, reserve: bool
) -> tuple[CustomerCart | None, dict[str, Sale], list[QuoteLineInput]]:
    quantities: dict[str, int] = {}
    prices: dict[str, int | None] = {}
    for item in payload.items:
        vid = item.variant_id
        quantities[vid] = quantities.get(vid, 0) + item.quantity
        if (
            quantities[vid] > 50
            or prices.setdefault(vid, item.expected_unit_price)
            != item.expected_unit_price
        ):
            raise HTTPException(422, "INVALID_ORDER_LINE")
    cart = None
    if payload.cart_version is not None:
        cart = CustomerCart(db, customer.id, payload.cart_version)
        cart.verify_selection(quantities)
    sales = sale_items(db, set(quantities), reserve=reserve)
    lines = []
    for vid, qty in quantities.items():
        sale = sales.get(vid)
        if not sale:
            raise conflict("PRODUCT_UNAVAILABLE")
        if prices[vid] is not None and sale.variant.list_price != prices[vid]:
            raise conflict("PRICE_CHANGED")
        if (reserve or cart) and sale.available < qty:
            raise conflict("OUT_OF_STOCK")
        lines.append(
            QuoteLineInput(
                variant_id=vid,
                product_id=sale.product.id,
                category_id=sale.product.category_id,
                unit_list_price=sale.variant.list_price,
                quantity=qty,
            )
        )
    return cart, sales, lines


def compute_quote(
    db: Session,
    customer: Customer,
    payload: CheckoutQuoteRequest,
    directory: list[Province],
) -> CheckoutQuoteResponse:
    recipient, address = _delivery(db, customer, payload, directory)
    _, sales, voucher_lines = _resolve(db, customer, payload, reserve=False)
    quote_lines = []
    for line in voucher_lines:
        sale = sales[line.variant_id]
        v, p, qty = sale.variant, sale.product, line.quantity
        quote_lines.append(
            QuoteLineDTO(
                variant_id=v.id,
                sku=v.sku,
                product_id=p.id,
                product_slug=p.slug,
                product_name=p.name,
                color=v.color,
                size=v.size,
                image=sale.image,
                unit_list_price=v.list_price,
                quantity=qty,
                line_total=v.list_price * qty,
                in_stock=sale.available >= qty,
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
        address_version=_address_version(
            customer.id, payload.address_id, recipient, address
        ),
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
    directory: list[Province] | Callable[[], list[Province]],
    idempotency_key: str,
    lock_customer: Callable[[], Customer] | None = None,
) -> OrderDTO:
    # Keep old keys replayable when the precondition was absent.
    submitted = payload.model_dump(mode="json")
    if payload.address_version is None:
        submitted.pop("address_version")
    req_hash = hashlib.sha256(
        json.dumps(submitted, sort_keys=True).encode("utf-8")
    ).hexdigest()

    customer_id = customer.id

    def replay() -> OrderDTO | None:
        existing = db.scalar(
            select(Order).where(
                Order.customer_id == customer_id,
                Order.idempotency_key == idempotency_key,
            )
        )
        if existing is None:
            return None
        if existing.request_hash != req_hash:
            raise HTTPException(
                409, "Idempotency-Key đã được dùng cho một yêu cầu đặt hàng khác."
            )
        return build_order_dto(db, existing)

    if callable(directory):
        if previous := replay():
            return previous
        # Release the auth session write before calling the directory service.
        db.commit()
        directory = directory()

    # Another request can finish during the lookup. Serialize writers and recheck.
    active = (
        lock_customer()
        if lock_customer is not None
        else db.get(Customer, customer_id, with_for_update=True, populate_existing=True)
    )
    if not active or active.id != customer_id or active.status != "ACTIVE":
        raise HTTPException(403, "CUSTOMER_INACTIVE")
    if previous := replay():
        return previous

    if not active.email_verified_at or not (active.email or "").strip():
        raise HTTPException(
            403,
            {
                "code": "EMAIL_NOT_VERIFIED",
                "message": "Vui lòng xác minh email trước khi đặt hàng.",
            },
        )
    try:
        recipient, address = _delivery(db, active, payload, directory)
    except HTTPException as exc:
        if payload.address_version and exc.status_code in (404, 422):
            # A previously quoted address may have been deleted or invalidated.
            raise conflict("ADDRESS_CHANGED") from exc
        raise
    assert recipient and address
    if payload.address_id and payload.address_version != _address_version(
        customer_id, payload.address_id, recipient, address
    ):
        raise conflict("ADDRESS_CHANGED")
    cart, sales, voucher_lines = _resolve(db, active, payload, reserve=True)
    now = datetime.now(UTC)
    method = payload.payment_method.upper()
    deadline = (
        now + timedelta(minutes=PAYMENT_DEADLINE_MINUTES)
        if method == "STRIPE"
        else now + timedelta(days=7)
    )

    resolved_items: list[tuple[ProductVariant, Product, int, UUID | None, str]] = []
    for line in voucher_lines:
        sale = sales[line.variant_id]
        resolved_items.append(
            (sale.variant, sale.product, line.quantity, sale.asset_id, sale.image)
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
        raise conflict("PRICE_CHANGED")

    total = total_vnd(subtotal, discount_amount, shipping_fee)
    if payload.expected_total is not None and total != payload.expected_total:
        raise conflict("PRICE_CHANGED")
    if method == "STRIPE" and (total < STRIPE_MIN_VND or total > STRIPE_MAX_VND):
        raise HTTPException(
            422,
            f"Tổng thanh toán Stripe VND phải nằm trong khoảng {STRIPE_MIN_VND:,} ₫ – {STRIPE_MAX_VND:,} ₫.",
        )

    customer_email = active.email.strip().lower()
    if total <= 0:
        raise conflict("INVALID_ORDER_TOTAL")
    initial_status = "PENDING_PAYMENT" if method == "STRIPE" else "CONFIRMED"

    order = Order(
        customer_id=customer.id,
        status=initial_status,
        customer_name=recipient.full_name,
        customer_phone=recipient.phone,
        customer_email=customer_email,
        shipping_address=address.model_dump(),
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
            raise conflict("PRICE_CHANGED")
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
    if cart:
        cart.remove_purchased(set(sales))
    db.commit()
    db.refresh(order)
    return build_order_dto(db, order)
