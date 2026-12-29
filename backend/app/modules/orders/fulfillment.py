"""COD receipts, unsuccessful deliveries and warehouse inspection."""

from datetime import UTC, datetime
from uuid import UUID, uuid4

from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.modules.audit.models import record_audit
from app.modules.inventory.schemas import StockAdjustmentRequest
from app.modules.inventory.service import adjust_stock
from app.modules.notifications.service import enqueue_order_business_event
from app.modules.orders.models import Order, OrderItem, OrderStatusHistory
from app.modules.orders.repository import build_order_dto
from app.modules.orders.schemas import (
    AdminOrderDTO,
    CODConfirmation,
    DeliveryFailure,
    ReturnInspection,
)
from app.modules.payments.models import Payment
from app.modules.payments.service import record_cod
from app.modules.users.models import InternalAccount


def _lock(db: Session, order_id: UUID, actor: InternalAccount) -> Order:
    if actor.role_code != "ADMIN":
        raise HTTPException(403, "ADMIN_REQUIRED")
    order = db.get(Order, order_id, with_for_update=True, populate_existing=True)
    if not order:
        raise HTTPException(404, "ORDER_NOT_FOUND")
    return order


def returning(db: Session, order_id: UUID) -> bool:
    return (
        db.scalar(
            select(OrderStatusHistory.id).where(
                OrderStatusHistory.order_id == order_id,
                OrderStatusHistory.event_kind == "RETURN_REQUESTED",
            )
        )
        is not None
    )


def notify_cod(db: Session, order: Order) -> None:
    if (
        order.payment_method == "COD"
        and order.status == "COMPLETED"
        and order.settled_payment_id
    ):
        receipt = db.get(Payment, order.settled_payment_id)
        if (
            not receipt
            or receipt.provider != "COD"
            or receipt.status != "SUCCEEDED"
            or receipt.paid_at is None
            or receipt.paid_amount != order.total_amount
        ):
            raise HTTPException(409, "INVALID_COD_RECEIPT")
        enqueue_order_business_event(
            db,
            order_id=order.id,
            event_type="ORDER_COD_COLLECTED",
            source_event_id=receipt.id,
        )


def confirm_cod(
    db: Session,
    order_id: UUID,
    actor: InternalAccount,
    payload: CODConfirmation,
    settings: Settings,
) -> AdminOrderDTO:
    order = _lock(db, order_id, actor)
    if (
        order.payment_method != "COD"
        or order.status not in ("SHIPPING", "COMPLETED")
        or returning(db, order.id)
    ):
        raise HTTPException(409, "COD_NOT_COLLECTIBLE")
    if payload.paid_amount != order.total_amount:
        raise HTTPException(409, "COD_AMOUNT_MISMATCH")
    if order.settled_payment_id:
        receipt = db.get(Payment, order.settled_payment_id)
        if (
            not receipt
            or receipt.provider != "COD"
            or receipt.paid_amount != payload.paid_amount
            or (payload.paid_at and receipt.paid_at != payload.paid_at)
        ):
            raise HTTPException(409, "COD_RECEIPT_CONFLICT")
        return build_order_dto(db, order)
    now = datetime.now(UTC)
    when = payload.paid_at or now
    if when > now or when < order.created_at:
        raise HTTPException(422, "INVALID_COLLECTION_TIME")
    receipt = record_cod(db, order, settings, payload.paid_amount, when)
    order.settled_payment_id = receipt.id
    order.paid_at = when
    order.updated_at = now
    order.version += 1
    record_audit(
        db,
        actor_type="INTERNAL",
        internal_account_id=actor.id,
        actor_role=actor.role_code,
        action="ORDER_COD_COLLECTED",
        entity_type="ORDER",
        entity_id=str(order.id),
        changes={
            "payment_id": str(receipt.id),
            "paid_amount": receipt.paid_amount,
            "paid_at": when.isoformat(),
        },
    )
    notify_cod(db, order)
    db.commit()
    return build_order_dto(db, order)


def _event(
    db: Session,
    order: Order,
    actor: InternalAccount,
    payload: DeliveryFailure | ReturnInspection,
    kind: str,
) -> None:
    event_id = uuid4()
    details = payload.model_dump(exclude={"reason", "internal_note"})
    now = datetime.now(UTC)
    order.version += 1
    order.updated_at = now
    db.add(
        OrderStatusHistory(
            order_id=order.id,
            actor_type="INTERNAL",
            internal_account_id=actor.id,
            event_kind=kind,
            event_id=event_id,
            from_status="SHIPPING",
            to_status=order.status,
            reason=payload.reason,
            internal_note=payload.internal_note,
            details=details,
            created_at=now,
        )
    )
    record_audit(
        db,
        actor_type="INTERNAL",
        internal_account_id=actor.id,
        actor_role=actor.role_code,
        action=kind,
        entity_type="ORDER",
        entity_id=str(order.id),
        changes=details,
        reason=payload.reason,
    )
    if isinstance(payload, DeliveryFailure):
        enqueue_order_business_event(
            db,
            order_id=order.id,
            event_type="ORDER_DELIVERY_FAILED",
            source_event_id=event_id,
        )


def delivery_failure(
    db: Session, order_id: UUID, actor: InternalAccount, payload: DeliveryFailure
) -> AdminOrderDTO:
    order = _lock(db, order_id, actor)
    if (
        order.status != "SHIPPING"
        or order.version != payload.version
        or returning(db, order.id)
    ):
        raise HTTPException(409, "DELIVERY_CONFLICT")
    if order.payment_method == "COD" and order.settled_payment_id:
        raise HTTPException(409, "COLLECTED_COD_REQUIRES_REVIEW")
    # A shipped order already consumed its voucher. Neither path releases it.
    _event(
        db,
        order,
        actor,
        payload,
        "RETURN_REQUESTED" if payload.action == "RETURN" else "REDELIVERY",
    )
    db.commit()
    return build_order_dto(db, order)


def inspect_return(
    db: Session, order_id: UUID, actor: InternalAccount, payload: ReturnInspection
) -> AdminOrderDTO:
    order = _lock(db, order_id, actor)
    if order.status == "RETURNED":
        event = db.scalar(
            select(OrderStatusHistory).where(
                OrderStatusHistory.order_id == order.id,
                OrderStatusHistory.event_kind == "RETURN_RECEIVED",
            )
        )
        if event and event.details == payload.model_dump(
            exclude={"reason", "internal_note"}
        ):
            return build_order_dto(db, order)
    if (
        order.status != "SHIPPING"
        or order.version != payload.version
        or not returning(db, order.id)
    ):
        raise HTTPException(409, "RETURN_NOT_PENDING")
    quantities = {
        i.variant_id: i.quantity
        for i in db.scalars(select(OrderItem).where(OrderItem.order_id == order.id))
    }
    if not payload.sellable.keys() <= payload.received.keys() or any(
        vid not in quantities
        or not 0 <= payload.sellable.get(vid, 0) <= qty <= quantities[vid]
        for vid, qty in payload.received.items()
    ):
        raise HTTPException(422, "INVALID_RETURN_QUANTITY")
    # Inventory.adjust_stock currently commits. Bind it to a savepoint on this
    # connection so that a later failure rolls back the entire inspection.
    for vid, qty in sorted(payload.sellable.items()):
        if qty:
            adjustment = StockAdjustmentRequest(
                delta_on_hand=qty,
                reason=f"Nhận lại hàng đạt kiểm tra từ đơn {order.id}",
                idempotency_key=f"return:{order.id}",
            )
            with Session(
                bind=db.connection(), join_transaction_mode="create_savepoint"
            ) as stock:
                adjust_stock(stock, vid, adjustment, actor)
    order.status = "RETURNED"
    _event(db, order, actor, payload, "RETURN_RECEIVED")
    db.commit()
    return build_order_dto(db, order)
