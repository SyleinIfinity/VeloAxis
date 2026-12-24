from uuid import UUID

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.customer_mutation import customer_mutation
from app.db.session import get_db
from app.modules.auth.dependencies import get_current_user
from app.modules.orders import service
from app.modules.orders.schemas import OrderDTO, OrderPageDTO, OrderStatus
from app.modules.users.models import User

router = APIRouter(prefix="/api/v1/orders", tags=["orders"])


@router.get("", response_model=OrderPageDTO)
def list_orders(
    status: OrderStatus | None = None,
    q: str = Query(default="", max_length=200),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> OrderPageDTO:
    return service.list_orders(db, user.id, status, q, page, page_size)


@router.get("/{order_id}", response_model=OrderDTO)
def get_order(
    order_id: UUID,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> OrderDTO:
    return service.get_order(db, user.id, order_id)


@router.post(
    "/{order_id}/cancel",
    response_model=OrderDTO,
    dependencies=[Depends(customer_mutation)],
)
def cancel_order(
    order_id: UUID,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> OrderDTO:
    return service.cancel_order(db, user.id, order_id)
