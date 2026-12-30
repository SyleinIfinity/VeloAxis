from __future__ import annotations

from datetime import UTC, datetime
from uuid import UUID

from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.codes import format_order_code
from app.core.config import Settings
from app.modules.audit.models import record_audit
from app.modules.inventory import reservations
from app.modules.notifications import service as notif_service
from app.modules.orders.fulfillment import notify_cod, returning
from app.modules.orders.models import (
    Order,
    OrderAssignment,
    OrderStatusHistory,
)
from app.modules.orders.repository import build_order_dto
from app.modules.orders.schemas import AdminOrderDTO, AdminOrderPageDTO
from app.modules.orders.state_machine import NEXT_TRANSITIONS, is_safe_to_cancel
from app.modules.payments.attempts import (
    blocks_another_attempt,
    lock_attempts,
    needs_review,
)
from app.modules.payments.models import Payment
from app.modules.payments.service import close_for_release
from app.modules.users.models import Customer, InternalAccount
from app.modules.vouchers import service as voucher_service


def _cancel_order_impl(
    db: Session,
    *,
    order_id: UUID,
    customer: Customer | None,
    admin: InternalAccount | None,
    reason: str,
    settings: Settings | None,
    internal_note: str | None = None,
) -> AdminOrderDTO:
    stmt = select(Order).where(Order.id == order_id).with_for_update()
    if customer is not None:
        stmt = stmt.where(Order.customer_id == customer.id)
    order = db.scalar(stmt)
    if order is None:
        raise HTTPException(404, "Không tìm thấy đơn hàng.")
    if order.status == "CANCELLED":
        return build_order_dto(db, order)
    if order.status != "PENDING_PAYMENT" and not (
        order.payment_method == "COD" and order.status == "CONFIRMED"
    ):
        raise HTTPException(409, "Đơn hàng không còn đủ điều kiện hủy.")

    if order.payment_method == "STRIPE" and settings:
        close_for_release(db, settings, order.id)
        order = db.scalar(stmt.execution_options(populate_existing=True))
        if (
            order is None
            or order.status != "PENDING_PAYMENT"
            or order.settled_payment_id
        ):
            raise HTTPException(409, "PAYMENT_REVIEW_REQUIRED")
    payments = list(
        db.scalars(
            select(Payment)
            .where(Payment.order_id == order.id)
            .with_for_update()
            .execution_options(populate_existing=True)
        )
    )
    if order.paid_at or order.settled_payment_id or not is_safe_to_cancel(payments):
        raise HTTPException(
            409, "Cần đối soát và đóng phiên thanh toán trước khi hủy đơn."
        )

    now = datetime.now(UTC)
    old_status = order.status
    order.status = "CANCELLED"
    order.version += 1
    order.updated_at = now

    reservations.finish(
        db, order, now, consume=False, actor_id=admin.id if admin else None
    )
    voucher_service.release_voucher_for_order(db, order_id=order.id)
    if customer is not None:
        db.add(
            OrderStatusHistory(
                order_id=order.id,
                actor_type="CUSTOMER",
                internal_account_id=None,
                customer_id=customer.id,
                from_status=old_status,
                to_status="CANCELLED",
                internal_note=internal_note,
                reason=reason,
                created_at=now,
            )
        )
        record_audit(
            db,
            actor_type="CUSTOMER",
            customer_id=customer.id,
            actor_role="CUSTOMER",
            action="ORDER_CANCELLED",
            entity_type="ORDER",
            entity_id=str(order.id),
            changes={"from_status": old_status, "to_status": "CANCELLED"},
            reason=reason,
        )
    else:
        assert admin is not None
        db.add(
            OrderStatusHistory(
                order_id=order.id,
                actor_type="INTERNAL",
                internal_account_id=admin.id,
                customer_id=None,
                from_status=old_status,
                to_status="CANCELLED",
                internal_note=internal_note,
                reason=reason,
                created_at=now,
            )
        )
        record_audit(
            db,
            actor_type="INTERNAL",
            internal_account_id=admin.id,
            actor_role=admin.role_code,
            action="ORDER_CANCELLED",
            entity_type="ORDER",
            entity_id=str(order.id),
            changes={"from_status": old_status, "to_status": "CANCELLED"},
            reason=reason,
        )
    notif_service.enqueue_email(
        db,
        event_type="ORDER_STATUS_UPDATED",
        dedup_key=f"order_status:{order.id}:CANCELLED:v{order.version}",
        recipient=order.customer_email,
        payload={
            "order_number": format_order_code(order.order_number),
            "status": "CANCELLED",
            "customer_name": order.customer_name,
            "note": reason,
        },
        order_id=order.id,
    )
    db.commit()
    return build_order_dto(db, order)


def cancel_order_by_customer(
    db: Session,
    *,
    customer: Customer,
    order_id: UUID,
    reason: str = "Khách hàng hủy đơn",
    settings: Settings | None = None,
) -> AdminOrderDTO:
    return _cancel_order_impl(
        db,
        order_id=order_id,
        customer=customer,
        admin=None,
        reason=reason,
        settings=settings,
    )


def cancel_order_by_admin(
    db: Session,
    *,
    admin: InternalAccount,
    order_id: UUID,
    reason: str,
    internal_note: str | None = None,
    settings: Settings | None = None,
) -> AdminOrderDTO:
    if admin.role_code != "ADMIN" or not reason.strip():
        raise HTTPException(403, "ADMIN_REASON_REQUIRED")
    return _cancel_order_impl(
        db,
        order_id=order_id,
        customer=None,
        admin=admin,
        reason=reason,
        settings=settings,
        internal_note=internal_note,
    )


def transition_order(
    db: Session,
    *,
    actor: InternalAccount,
    order_id: UUID,
    to_status: str,
    internal_note: str | None = None,
    version: int,
    reason: str,
) -> AdminOrderDTO:
    order = db.get(Order, order_id, with_for_update=True, populate_existing=True)
    if order is None:
        raise HTTPException(404, "Không tìm thấy đơn hàng.")
    if actor.role_code == "STAFF" and order.assigned_staff_id != actor.id:
        raise HTTPException(404, "Không tìm thấy đơn hàng trong phạm vi phân công.")
    if order.version != version:
        raise HTTPException(409, "VERSION_CONFLICT")
    if returning(db, order.id):
        raise HTTPException(409, "RETURN_PENDING")
    if order.payment_method == "STRIPE":
        attempts = lock_attempts(db, order_id)
        if any(map(needs_review, attempts)) or blocks_another_attempt(
            attempts, order.settled_payment_id
        ):
            raise HTTPException(409, "PAYMENT_REVIEW_REQUIRED")
    allowed = NEXT_TRANSITIONS.get(order.status, set())
    if to_status not in allowed:
        raise HTTPException(
            409, f"Không thể chuyển đơn từ {order.status} sang {to_status}."
        )
    now = datetime.now(UTC)
    old = order.status
    if order.payment_method == "COD" and to_status == "SHIPPING":
        reservations.finish(db, order, now, consume=True, actor_id=actor.id)
        voucher_service.mark_voucher_used(db, order_id=order.id)
    order.status = to_status
    order.version += 1
    order.updated_at = now
    db.add(
        OrderStatusHistory(
            order_id=order.id,
            actor_type="INTERNAL",
            internal_account_id=actor.id,
            customer_id=None,
            from_status=old,
            to_status=to_status,
            internal_note=internal_note,
            reason=reason,
            created_at=now,
        )
    )
    record_audit(
        db,
        actor_type="INTERNAL",
        internal_account_id=actor.id,
        actor_role=actor.role_code,
        action="ORDER_STATUS_TRANSITION",
        entity_type="ORDER",
        entity_id=str(order.id),
        changes={"from_status": old, "to_status": to_status},
        reason=reason,
    )
    notif_service.enqueue_email(
        db,
        event_type="ORDER_STATUS_UPDATED",
        dedup_key=f"order_status:{order.id}:{to_status}:v{order.version}",
        recipient=order.customer_email,
        payload={
            "order_number": format_order_code(order.order_number),
            "status": to_status,
            "customer_name": order.customer_name,
            "note": reason,
        },
        order_id=order.id,
    )
    notify_cod(db, order)
    db.commit()
    return build_order_dto(db, order)


def assign_order(
    db: Session,
    *,
    admin: InternalAccount,
    order_id: UUID,
    staff_id: UUID | None,
    version: int,
    reason: str,
) -> AdminOrderDTO:
    # Khóa nhân viên trước đơn (cùng thứ tự với luồng khóa tài khoản).
    staff = (
        db.get(
            InternalAccount,
            staff_id,
            with_for_update={"read": True},
            populate_existing=True,
        )
        if staff_id is not None
        else None
    )
    order = db.get(Order, order_id, with_for_update=True, populate_existing=True)
    if order is None:
        raise HTTPException(404, "Không tìm thấy đơn hàng.")
    if order.version != version:
        raise HTTPException(409, "VERSION_CONFLICT")
    if order.status in TERMINAL:
        raise HTTPException(409, "ORDER_CLOSED")
    if staff_id is not None:
        if staff is None or staff.role_code != "STAFF" or staff.status != "ACTIVE":
            raise HTTPException(422, "Nhân viên được phân công phải đang hoạt động.")

    old_staff = order.assigned_staff_id
    now = datetime.now(UTC)
    order.assigned_staff_id = staff_id
    order.version += 1
    order.updated_at = now
    db.add(
        OrderAssignment(
            order_id=order.id,
            from_staff_id=old_staff,
            to_staff_id=staff_id,
            assigned_by=admin.id,
            reason=reason,
            created_at=now,
        )
    )
    record_audit(
        db,
        actor_type="INTERNAL",
        internal_account_id=admin.id,
        actor_role=admin.role_code,
        action="ORDER_ASSIGNED",
        entity_type="ORDER",
        entity_id=str(order.id),
        changes={
            "from_staff_id": str(old_staff) if old_staff else None,
            "to_staff_id": str(staff_id) if staff_id else None,
        },
        reason=reason,
    )
    db.commit()
    return build_order_dto(db, order)


TERMINAL = ("COMPLETED", "CANCELLED", "EXPIRED", "RETURNED")


def unassign_staff(
    db: Session, *, staff_id: UUID, admin: InternalAccount, reason: str
) -> int:
    """Staff lifecycle caller owns the transaction. Preserve terminal assignments."""
    orders = list(
        db.scalars(
            select(Order)
            .where(Order.assigned_staff_id == staff_id, Order.status.not_in(TERMINAL))
            .order_by(Order.id)
            .with_for_update()
            .execution_options(populate_existing=True)
        )
    )
    for order in orders:
        order.assigned_staff_id = None
        order.version += 1
        order.updated_at = datetime.now(UTC)
        db.add(
            OrderAssignment(
                order_id=order.id,
                from_staff_id=staff_id,
                to_staff_id=None,
                assigned_by=admin.id,
                reason=reason,
            )
        )
    db.flush()
    return len(orders)


def customer_orders(
    db: Session, customer_id: UUID, *, page: int = 1, page_size: int = 20
) -> AdminOrderPageDTO:
    from app.modules.orders.repository import list_orders

    return list_orders(db, customer_id=customer_id, page=page, page_size=page_size)


def customer_order_status(db: Session, customer_id: UUID, order_id: UUID) -> str | None:
    return db.scalar(
        select(Order.status).where(
            Order.id == order_id, Order.customer_id == customer_id
        )
    )
