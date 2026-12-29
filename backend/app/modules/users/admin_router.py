from typing import Literal
from uuid import UUID

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.customer_mutation import customer_mutation
from app.db.session import get_db
from app.modules.auth.dependencies import require_admin
from app.modules.orders.schemas import AdminOrderPageDTO
from app.modules.users import admin_service as service
from app.modules.users.admin_schemas import (
    AdminCustomerDTO,
    AdminCustomerPageDTO,
    UpdateCustomerStatusRequest,
)
from app.modules.users.models import InternalAccount

router = APIRouter(prefix="/api/v1/admin/customers", tags=["customers"])


@router.get("", response_model=AdminCustomerPageDTO)
def list_customers(
    q: str = Query(default="", max_length=254),
    status: Literal["ACTIVE", "SUSPENDED", "REVOKED"] | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    _admin: InternalAccount = Depends(require_admin),
    db: Session = Depends(get_db),
) -> AdminCustomerPageDTO:
    return service.list_customers(
        db, q=q, status=status, page=page, page_size=page_size
    )


@router.get("/{customer_id}", response_model=AdminCustomerDTO)
def get_customer(
    customer_id: UUID,
    _admin: InternalAccount = Depends(require_admin),
    db: Session = Depends(get_db),
) -> AdminCustomerDTO:
    return service.get_customer(db, customer_id)


@router.get("/{customer_id}/orders", response_model=AdminOrderPageDTO)
def customer_orders(
    customer_id: UUID,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    _admin: InternalAccount = Depends(require_admin),
    db: Session = Depends(get_db),
) -> AdminOrderPageDTO:
    return service.customer_orders(db, customer_id, page=page, page_size=page_size)


@router.patch(
    "/{customer_id}",
    response_model=AdminCustomerDTO,
    dependencies=[Depends(customer_mutation)],
)
def update_customer_status(
    customer_id: UUID,
    payload: UpdateCustomerStatusRequest,
    admin: InternalAccount = Depends(require_admin),
    db: Session = Depends(get_db),
) -> AdminCustomerDTO:
    return service.update_status(
        db, admin=admin, customer_id=customer_id, payload=payload
    )
