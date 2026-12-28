"""Admin order management and payment reconciliation routes."""

from __future__ import annotations

from typing import Any
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Request
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.core.customer_mutation import customer_mutation
from app.db.session import get_db
from app.modules.auth.dependencies import require_admin
from app.modules.notifications.schemas import DeliveryDTO, Page
from app.modules.notifications.service import delivery_status_for_order
from app.modules.orders import fulfillment, repository, service
from app.modules.orders.models import Order
from app.modules.orders.schemas import (
    AdminOrderDTO,
    AdminOrderPageDTO,
    CODConfirmation,
    DeliveryFailure,
    InternalReason,
    OrderAssignRequest,
    OrderStatus,
    OrderTransitionRequest,
    ReasonInput,
    RefundDTO,
    ReturnInspection,
)
from app.modules.payments import refunds
from app.modules.payments import service as payments
from app.modules.users.models import InternalAccount

router = APIRouter(tags=["orders"])
write_guard = [Depends(customer_mutation)]


def _settings(request: Request) -> Settings:
    s = getattr(request.app.state, "settings", None)
    return s if isinstance(s, Settings) else Settings()


@router.get("/api/v1/admin/orders", response_model=AdminOrderPageDTO)
def admin_list_orders(
    status: OrderStatus | None = Query(default=None),
    q: str = Query(default=""),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    _admin: InternalAccount = Depends(require_admin),
    db: Session = Depends(get_db),
) -> AdminOrderPageDTO:
    return repository.list_orders(
        db, status=status, q=q, page=page, page_size=page_size
    )


@router.get("/api/v1/admin/orders/{order_id}", response_model=AdminOrderDTO)
def admin_get_order(
    order_id: UUID,
    _admin: InternalAccount = Depends(require_admin),
    db: Session = Depends(get_db),
) -> AdminOrderDTO:
    order = db.get(Order, order_id)
    if order is None:
        raise HTTPException(404, "Không tìm thấy đơn hàng.")
    dto = repository.build_order_dto(db, order)
    dto.deliveries = Page[DeliveryDTO].model_validate(
        delivery_status_for_order(db, order_id=order.id)
    )
    return dto


@router.patch(
    "/api/v1/admin/orders/{order_id}/assignment",
    response_model=AdminOrderDTO,
    dependencies=write_guard,
)
def admin_assign_order(
    order_id: UUID,
    payload: OrderAssignRequest,
    admin: InternalAccount = Depends(require_admin),
    db: Session = Depends(get_db),
) -> AdminOrderDTO:
    return service.assign_order(
        db,
        admin=admin,
        order_id=order_id,
        staff_id=payload.staff_id,
        version=payload.version,
        reason=payload.reason,
    )


@router.post(
    "/api/v1/admin/orders/{order_id}/transitions",
    response_model=AdminOrderDTO,
    dependencies=write_guard,
)
def admin_transition_order(
    order_id: UUID,
    payload: OrderTransitionRequest,
    admin: InternalAccount = Depends(require_admin),
    db: Session = Depends(get_db),
) -> AdminOrderDTO:
    return service.transition_order(
        db,
        actor=admin,
        order_id=order_id,
        to_status=payload.to_status,
        internal_note=payload.internal_note,
        version=payload.version,
        reason=payload.reason,
    )


@router.post(
    "/api/v1/admin/orders/{order_id}/cancel",
    response_model=AdminOrderDTO,
    dependencies=write_guard,
)
def admin_cancel_order(
    order_id: UUID,
    payload: InternalReason,
    request: Request,
    admin: InternalAccount = Depends(require_admin),
    db: Session = Depends(get_db),
) -> AdminOrderDTO:
    return service.cancel_order_by_admin(
        db,
        admin=admin,
        order_id=order_id,
        reason=payload.reason,
        internal_note=payload.internal_note,
        settings=_settings(request),
    )


@router.post(
    "/api/v1/admin/payments/{payment_id}/reconcile",
    dependencies=write_guard,
)
def admin_reconcile_payment(
    payment_id: UUID,
    request: Request,
    session_id: str | None = Query(default=None, min_length=1, max_length=255),
    intent_id: str | None = Query(default=None, min_length=1, max_length=255),
    admin: InternalAccount = Depends(require_admin),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    return payments.reconcile_payment(
        db,
        settings=_settings(request),
        admin=admin,
        payment_id=payment_id,
        session_id=session_id,
        intent_id=intent_id,
    )


@router.post(
    "/api/v1/admin/orders/{order_id}/cod-confirmation",
    response_model=AdminOrderDTO,
    dependencies=write_guard,
)
def confirm_cod(
    order_id: UUID,
    payload: CODConfirmation,
    request: Request,
    admin: InternalAccount = Depends(require_admin),
    db: Session = Depends(get_db),
) -> AdminOrderDTO:
    return fulfillment.confirm_cod(db, order_id, admin, payload, _settings(request))


@router.post(
    "/api/v1/admin/orders/{order_id}/delivery-failures",
    response_model=AdminOrderDTO,
    dependencies=write_guard,
)
def delivery_failure(
    order_id: UUID,
    payload: DeliveryFailure,
    admin: InternalAccount = Depends(require_admin),
    db: Session = Depends(get_db),
) -> AdminOrderDTO:
    return fulfillment.delivery_failure(db, order_id, admin, payload)


@router.post(
    "/api/v1/admin/orders/{order_id}/return-inspection",
    response_model=AdminOrderDTO,
    dependencies=write_guard,
)
def inspect_return(
    order_id: UUID,
    payload: ReturnInspection,
    admin: InternalAccount = Depends(require_admin),
    db: Session = Depends(get_db),
) -> AdminOrderDTO:
    return fulfillment.inspect_return(db, order_id, admin, payload)


@router.post(
    "/api/v1/admin/payments/{payment_id}/refund",
    response_model=RefundDTO,
    dependencies=write_guard,
)
def refund_payment(
    payment_id: UUID,
    payload: ReasonInput,
    request: Request,
    admin: InternalAccount = Depends(require_admin),
    db: Session = Depends(get_db),
) -> RefundDTO:
    return refunds.refund(db, _settings(request), payment_id, admin, payload.reason)
