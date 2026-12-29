"""operations routes."""

from __future__ import annotations

from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Request
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.core.customer_mutation import customer_mutation
from app.db.session import get_db
from app.modules.auth.dependencies import (
    require_staff_or_admin,
)
from app.modules.operations import service as operations
from app.modules.operations.schemas import IssueDTO
from app.modules.orders import repository, service
from app.modules.orders.models import Order
from app.modules.orders.schemas import (
    OrderIssueRequest,
    OrderStatus,
    OrderTransitionRequest,
    StaffOrderDTO,
    StaffOrderPageDTO,
)
from app.modules.users.models import InternalAccount

router = APIRouter(tags=["orders"])
write_guard = [Depends(customer_mutation)]


def _settings(request: Request) -> Settings:
    s = getattr(request.app.state, "settings", None)
    return s if isinstance(s, Settings) else Settings()


@router.get("/api/v1/staff/orders", response_model=StaffOrderPageDTO)
def staff_list_orders(
    status: OrderStatus | None = Query(default=None),
    q: str = Query(default=""),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    actor: InternalAccount = Depends(require_staff_or_admin),
    db: Session = Depends(get_db),
) -> StaffOrderPageDTO:
    return StaffOrderPageDTO.model_validate(
        repository.list_orders(
            db,
            assigned_staff_id=actor.id if actor.role_code == "STAFF" else None,
            status=status,
            q=q,
            page=page,
            page_size=page_size,
        ),
        from_attributes=True,
    )


@router.get("/api/v1/staff/orders/{order_id}", response_model=StaffOrderDTO)
def staff_get_order(
    order_id: UUID,
    actor: InternalAccount = Depends(require_staff_or_admin),
    db: Session = Depends(get_db),
) -> StaffOrderDTO:
    order = db.get(Order, order_id)
    if order is None or (
        actor.role_code == "STAFF" and order.assigned_staff_id != actor.id
    ):
        raise HTTPException(404, "Không tìm thấy đơn hàng trong phạm vi phân công.")
    return StaffOrderDTO.model_validate(
        repository.build_order_dto(db, order), from_attributes=True
    )


@router.post(
    "/api/v1/staff/orders/{order_id}/transitions",
    response_model=StaffOrderDTO,
    dependencies=write_guard,
)
def staff_transition_order(
    order_id: UUID,
    payload: OrderTransitionRequest,
    actor: InternalAccount = Depends(require_staff_or_admin),
    db: Session = Depends(get_db),
) -> StaffOrderDTO:
    return StaffOrderDTO.model_validate(
        service.transition_order(
            db,
            actor=actor,
            order_id=order_id,
            to_status=payload.to_status,
            internal_note=payload.internal_note,
            version=payload.version,
            reason=payload.reason,
        ),
        from_attributes=True,
    )


@router.post(
    "/api/v1/staff/orders/{order_id}/issues",
    response_model=IssueDTO,
    status_code=201,
    dependencies=write_guard,
)
def staff_report_order_issue(
    order_id: UUID,
    payload: OrderIssueRequest,
    actor: InternalAccount = Depends(require_staff_or_admin),
    db: Session = Depends(get_db),
) -> IssueDTO:
    issue = operations.report_order_issue(
        db, actor=actor, order_id=order_id, reason=payload.reason
    )
    return IssueDTO.model_validate(issue, from_attributes=True)
