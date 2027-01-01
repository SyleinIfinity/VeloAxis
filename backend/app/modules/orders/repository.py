from __future__ import annotations

from datetime import UTC, datetime
from uuid import UUID

from sqlalchemy import String, cast, func, or_, select
from sqlalchemy.orm import Session

from app.common.pagination import offset_for
from app.core.codes import format_order_code
from app.modules.inventory.models import InventoryReservation
from app.modules.orders.models import (
    Order,
    OrderItem,
    OrderStatusHistory,
)
from app.modules.orders.schemas import (
    AdminOrderDTO,
    AdminOrderPageDTO,
    InternalHistoryDTO,
    OrderLineDTO,
    OrderStatus,
    OrderStatusGroup,
    PaymentAttemptDTO,
    PaymentStatus,
    RecipientDTO,
    RefundDTO,
    ShippingAddressDTO,
)
from app.modules.orders.state_machine import is_safe_to_cancel
from app.modules.payments.attempts import needs_review
from app.modules.payments.models import Payment, PaymentRefund


def build_order_dto(db: Session, order: Order) -> AdminOrderDTO:
    return _build_many(db, [order])[0]


def _build_many(db: Session, orders: list[Order]) -> list[AdminOrderDTO]:
    if not orders:
        return []
    ids = [o.id for o in orders]

    def group(model, *sort):
        rows = {oid: [] for oid in ids}
        for row in db.scalars(
            select(model).where(model.order_id.in_(ids)).order_by(*sort)
        ):
            rows[row.order_id].append(row)
        return rows

    items = group(OrderItem, OrderItem.sku)
    history = group(
        OrderStatusHistory,
        OrderStatusHistory.created_at.desc(),
        OrderStatusHistory.id.desc(),
    )
    attempts = group(Payment, Payment.created_at.desc())
    consumed = set(
        db.scalars(
            select(InventoryReservation.order_id).where(
                InventoryReservation.order_id.in_(ids),
                InventoryReservation.status == "CONSUMED",
            )
        )
    )
    views = [
        _serialize(o, items[o.id], history[o.id], attempts[o.id], o.id in consumed)
        for o in orders
    ]
    by_id = {v.id: v for v in views}
    for oid, refund in db.execute(
        select(Payment.order_id, PaymentRefund)
        .join(Payment, Payment.id == PaymentRefund.payment_id)
        .where(Payment.order_id.in_(ids))
    ):
        by_id[oid].refunds.append(RefundDTO.model_validate(refund))
    return views


def _serialize(
    order: Order,
    items: list[OrderItem],
    history: list[OrderStatusHistory],
    payments: list[Payment],
    has_consumed: bool,
) -> AdminOrderDTO:
    latest_payment = next(
        (p for p in payments if p.id == order.settled_payment_id),
        payments[0] if payments else None,
    )
    payment_status: PaymentStatus = (
        latest_payment.status  # type: ignore[assignment]
        if latest_payment is not None
        else ("SUCCEEDED" if order.paid_at else "PENDING")
    )
    if any(map(needs_review, payments)):
        payment_status = "REVIEW_REQUIRED"
    addr = order.shipping_address or {}
    now = datetime.now(UTC)
    eligible_state = order.status == "PENDING_PAYMENT" or (
        order.payment_method == "COD" and order.status == "CONFIRMED"
    )
    has_open_payment = any(
        p.status in {"CREATING", "PENDING", "PROCESSING", "REVIEW_REQUIRED"}
        for p in payments
    )
    checkout_eligible = (
        order.status == "PENDING_PAYMENT"
        and order.payment_method == "STRIPE"
        and (order.payment_deadline is None or order.payment_deadline > now)
        and payment_status not in {"SUCCEEDED", "REFUNDED", "REVIEW_REQUIRED"}
        and not order.settled_payment_id
        and not order.paid_at
        and (
            not has_open_payment
            or (latest_payment is not None and latest_payment.status == "PENDING")
        )
    )

    return AdminOrderDTO(
        customer_id=order.customer_id,
        settled_payment_id=order.settled_payment_id,
        id=order.id,
        number=format_order_code(order.order_number),
        status=order.status,  # type: ignore[arg-type]
        items=[
            OrderLineDTO(
                variant_id=i.variant_id,
                sku=i.sku,
                product_name=i.product_name,
                product_slug=str((i.variant_snapshot or {}).get("product_slug") or ""),
                color=str((i.variant_snapshot or {}).get("color") or ""),
                size=str((i.variant_snapshot or {}).get("size") or ""),
                image=f"/api/v1/media/{i.image_asset_id}/raw"
                if i.image_asset_id
                else str((i.variant_snapshot or {}).get("image") or ""),
                unit_list_price=i.unit_price,
                unit_price=i.unit_price,
                quantity=i.quantity,
                line_total=i.unit_price * i.quantity,
            )
            for i in items
        ],
        subtotal=order.subtotal_amount,
        discount_amount=order.discount_amount,
        shipping_fee=order.shipping_fee,
        total=order.total_amount,
        currency=order.currency.strip(),
        voucher_snapshot=order.voucher_snapshot,
        recipient=RecipientDTO(
            full_name=order.customer_name, phone=order.customer_phone
        ),
        shipping_address=ShippingAddressDTO(
            street_address=str(addr.get("street_address") or ""),
            province_name=str(addr.get("province_name") or ""),
            ward_name=str(addr.get("ward_name") or ""),
            note=addr.get("note"),
        ),
        email=order.customer_email,
        created_at=order.created_at,
        payment_deadline=order.payment_deadline.isoformat()
        if order.payment_deadline
        else "",
        payment_method="stripe" if order.payment_method == "STRIPE" else "cod",
        stripe_mode="test" if order.payment_method == "STRIPE" else None,
        payment_status=payment_status,
        paid_at=order.paid_at,
        assigned_staff_id=order.assigned_staff_id,
        version=order.version,
        history=[
            InternalHistoryDTO(
                actor_type=h.actor_type,
                internal_account_id=h.internal_account_id,
                event_kind=h.event_kind,
                internal_note=h.internal_note,
                details=h.details,
                status=h.to_status,  # type: ignore[arg-type]
                from_status=h.from_status,
                reason=h.reason,
                at=h.created_at,
            )
            for h in history
        ],
        payments=[
            PaymentAttemptDTO(
                id=p.id,
                intent_id=p.intent_id,
                review_reason=p.review_reason,
                last_error_code=p.last_error_code,
                transaction_code=p.transaction_code,
                provider=p.provider,
                payment_mode=p.payment_mode,
                status=p.status,  # type: ignore[arg-type]
                expected_amount=p.expected_amount,
                paid_amount=p.paid_amount,
                session_id=p.session_id,
                review_required=p.review_required,
                paid_at=p.paid_at,
                created_at=p.created_at,
            )
            for p in payments
        ],
        checkout_eligible=checkout_eligible,
        cancel_eligible=eligible_state
        and not order.paid_at
        and not order.settled_payment_id
        and (
            is_safe_to_cancel(payments)
            or (
                payment_status == "PENDING"
                and latest_payment is not None
                and bool(latest_payment.session_id)
            )
        )
        and not has_consumed,
    )


def list_orders(
    db: Session,
    *,
    customer_id: UUID | None = None,
    assigned_staff_id: UUID | None = None,
    status: OrderStatus | None = None,
    status_group: OrderStatusGroup | None = None,
    q: str = "",
    page: int = 1,
    page_size: int = 20,
) -> AdminOrderPageDTO:
    stmt = select(Order)
    if customer_id is not None:
        stmt = stmt.where(Order.customer_id == customer_id)
    if assigned_staff_id is not None:
        stmt = stmt.where(Order.assigned_staff_id == assigned_staff_id)
    if status is not None:
        stmt = stmt.where(Order.status == status)
    if status_group == "history":
        stmt = stmt.where(Order.status.in_(("CANCELLED", "EXPIRED", "RETURNED")))
    if q.strip():
        term = q.strip()

        def match(col):
            return col.icontains(term, autoescape=True)

        number = cast(Order.order_number, String)
        code = func.concat(
            "VA-", func.lpad(number, func.greatest(6, func.length(number)), "0")
        )
        lines = (
            select(OrderItem)
            .where(
                OrderItem.order_id == Order.id,
                or_(match(OrderItem.product_name), match(OrderItem.sku)),
            )
            .exists()
        )
        stmt = stmt.where(
            or_(
                match(code),
                match(Order.customer_name),
                match(Order.customer_phone),
                lines,
            )
        )
    total = (
        db.scalar(select(func.count()).select_from(stmt.order_by(None).subquery())) or 0
    )
    sliced = db.scalars(
        stmt.order_by(Order.created_at.desc(), Order.id.desc())
        .offset(offset_for(page, page_size))
        .limit(page_size)
    )
    return AdminOrderPageDTO(
        items=_build_many(db, list(sliced)),
        page=page,
        page_size=page_size,
        total=total,
    )
