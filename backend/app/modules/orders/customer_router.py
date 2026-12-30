"""customer routes."""

from __future__ import annotations

from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, Header, HTTPException, Query, Request
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.core.customer_mutation import customer_mutation
from app.db.session import get_db
from app.integrations.locations import Province, get_locations
from app.modules.auth.dependencies import (
    get_current_customer,
    get_locked_customer,
    require_customer,
)
from app.modules.checkout import service as checkout
from app.modules.checkout.schemas import (
    CheckoutQuoteRequest,
    CheckoutQuoteResponse,
    CreateOrderRequest,
)
from app.modules.orders import repository, service
from app.modules.orders.models import Order
from app.modules.orders.schemas import (
    CheckoutSessionResponse,
    OrderDTO,
    OrderPageDTO,
    OrderStatus,
    OrderStatusGroup,
    ReasonInput,
)
from app.modules.payments import service as payments
from app.modules.users.models import Customer

router = APIRouter(tags=["orders"])
write_guard = [Depends(customer_mutation)]


def _settings(request: Request) -> Settings:
    s = getattr(request.app.state, "settings", None)
    return s if isinstance(s, Settings) else Settings()


def checkout_customer(
    expected: UUID = Header(alias="X-Expected-Customer-Id"),
    customer: Customer = Depends(require_customer),
) -> Customer:
    """The header is a precondition. Only the cookie determines the actual owner."""
    if expected != customer.id:
        raise HTTPException(
            409,
            {"code": "CUSTOMER_CHANGED", "message": "Tài khoản đặt hàng đã thay đổi."},
        )
    return customer


def quote_directory(request: Request, payload: CheckoutQuoteRequest) -> list[Province]:
    if payload.address_id or payload.shipping_address:
        return get_locations(request)
    return []


@router.post(
    "/api/v1/checkout/quote",
    response_model=CheckoutQuoteResponse,
    dependencies=write_guard,
)
def checkout_quote(
    payload: CheckoutQuoteRequest,
    request: Request,
    customer: Customer = Depends(checkout_customer),
    directory: list[Province] = Depends(quote_directory),
    db: Session = Depends(get_db),
) -> CheckoutQuoteResponse:
    # Directory lookup can outlive the session that started this request.
    customer = get_locked_customer(request, customer, db)
    return checkout.compute_quote(db, customer, payload, directory)


@router.post(
    "/api/v1/orders",
    response_model=OrderDTO,
    status_code=201,
    dependencies=write_guard,
)
def create_order(
    payload: CreateOrderRequest,
    request: Request,
    idempotency_key: str = Header(
        alias="Idempotency-Key", min_length=1, max_length=128, pattern=r"^\S+$"
    ),
    customer: Customer = Depends(checkout_customer),
    db: Session = Depends(get_db),
) -> OrderDTO:
    return checkout.create_order(
        db,
        customer=customer,
        payload=payload,
        idempotency_key=idempotency_key,
        directory=lambda: get_locations(request),
        lock_customer=lambda: get_locked_customer(request, customer, db),
    )


@router.get("/api/v1/orders", response_model=OrderPageDTO)
def list_my_orders(
    status: OrderStatus | None = Query(default=None),
    status_group: OrderStatusGroup | None = Query(
        default=None,
        description="history gồm CANCELLED, EXPIRED, RETURNED. Dùng riêng với status.",
    ),
    q: str = Query(default=""),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    customer: Customer = Depends(get_current_customer),
    db: Session = Depends(get_db),
) -> OrderPageDTO:
    if status is not None and status_group is not None:
        raise HTTPException(422, "Chỉ chọn một trạng thái hoặc một nhóm trạng thái.")
    return repository.list_orders(
        db,
        customer_id=customer.id,
        status=status,
        status_group=status_group,
        q=q,
        page=page,
        page_size=page_size,
    )


@router.get("/api/v1/orders/{order_id}", response_model=OrderDTO)
def get_my_order(
    order_id: UUID,
    customer: Customer = Depends(get_current_customer),
    db: Session = Depends(get_db),
) -> OrderDTO:
    order = db.scalars(
        select(Order).where(Order.id == order_id, Order.customer_id == customer.id)
    ).first()
    if order is None:
        raise HTTPException(404, "Không tìm thấy đơn hàng.")
    return repository.build_order_dto(db, order)


@router.post(
    "/api/v1/orders/{order_id}/checkout",
    response_model=CheckoutSessionResponse,
    dependencies=write_guard,
)
def start_order_checkout(
    order_id: UUID,
    request: Request,
    idempotency_key: str | None = Header(
        default=None,
        alias="Idempotency-Key",
        min_length=1,
        max_length=128,
        pattern=r"^\S+$",
    ),
    customer: Customer = Depends(require_customer),
    db: Session = Depends(get_db),
) -> CheckoutSessionResponse:
    key = idempotency_key or f"checkout:{order_id}:{uuid4().hex}"
    return payments.start_order_checkout(
        db,
        settings=_settings(request),
        customer=customer,
        order_id=order_id,
        idempotency_key=key,
    )


@router.post(
    "/api/v1/orders/{order_id}/cancel",
    response_model=OrderDTO,
    dependencies=write_guard,
)
def cancel_my_order(
    order_id: UUID,
    request: Request,
    payload: ReasonInput | None = None,
    customer: Customer = Depends(get_current_customer),
    db: Session = Depends(get_db),
) -> OrderDTO:
    return service.cancel_order_by_customer(
        db,
        customer=customer,
        order_id=order_id,
        settings=_settings(request),
        reason=payload.reason if payload else "Khách hàng hủy đơn",
    )
