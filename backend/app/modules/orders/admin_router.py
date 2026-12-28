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
from app.modules.orders import repository, service
from app.modules.orders.models import Order
from app.modules.orders.schemas import (
    OrderAssignRequest,
    OrderDTO,
    OrderPageDTO,
    OrderStatus,
    OrderTransitionRequest,
)
from app.modules.payments import service as payments
from app.modules.users.models import InternalAccount

router = APIRouter(tags=["orders"])
write_guard = [Depends(customer_mutation)]


def _settings(request: Request) -> Settings:
    s = getattr(request.app.state, "settings", None)
    return s if isinstance(s, Settings) else Settings()


@router.get("/api/v1/admin/orders", response_model=OrderPageDTO)
def admin_list_orders(
    status: OrderStatus | None = Query(default=None),
    q: str = Query(default=""),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    _admin: InternalAccount = Depends(require_admin),
    db: Session = Depends(get_db),
) -> OrderPageDTO:
    return repository.list_orders(
        db, status=status, q=q, page=page, page_size=page_size
    )


@router.get("/api/v1/admin/orders/{order_id}", response_model=OrderDTO)
def admin_get_order(
    order_id: UUID,
    _admin: InternalAccount = Depends(require_admin),
    db: Session = Depends(get_db),
) -> OrderDTO:
    order = db.get(Order, order_id)
    if order is None:
        raise HTTPException(404, "Không tìm thấy đơn hàng.")
    return repository.build_order_dto(db, order)


@router.patch(
    "/api/v1/admin/orders/{order_id}/assignment",
    response_model=OrderDTO,
    dependencies=write_guard,
)
def admin_assign_order(
    order_id: UUID,
    payload: OrderAssignRequest,
    admin: InternalAccount = Depends(require_admin),
    db: Session = Depends(get_db),
) -> OrderDTO:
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
    response_model=OrderDTO,
    dependencies=write_guard,
)
def admin_transition_order(
    order_id: UUID,
    payload: OrderTransitionRequest,
    admin: InternalAccount = Depends(require_admin),
    db: Session = Depends(get_db),
) -> OrderDTO:
    return service.transition_order(
        db,
        actor=admin,
        order_id=order_id,
        to_status=payload.to_status,
        version=payload.version,
        reason=payload.reason,
    )


@router.post(
    "/api/v1/admin/orders/{order_id}/cancel",
    response_model=OrderDTO,
    dependencies=write_guard,
)
def admin_cancel_order(
    order_id: UUID,
    admin: InternalAccount = Depends(require_admin),
    db: Session = Depends(get_db),
) -> OrderDTO:
    return service.cancel_order_by_admin(
        db, admin=admin, order_id=order_id, reason="Admin hủy đơn"
    )


@router.post(
    "/api/v1/admin/payments/{payment_id}/reconcile",
    dependencies=write_guard,
)
def admin_reconcile_payment(
    payment_id: UUID,
    request: Request,
    admin: InternalAccount = Depends(require_admin),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    return payments.reconcile_payment(
        db, settings=_settings(request), admin=admin, payment_id=payment_id
    )
