from datetime import datetime
from typing import Any, Literal
from uuid import UUID

from pydantic import BaseModel, Field

OrderStatus = Literal[
    "PENDING_PAYMENT",
    "CONFIRMED",
    "PREPARING",
    "SHIPPING",
    "COMPLETED",
    "CANCELLED",
    "EXPIRED",
]
PaymentStatus = Literal[
    "CREATING",
    "PENDING",
    "PROCESSING",
    "SUCCEEDED",
    "FAILED",
    "EXPIRED",
    "CANCELLED",
    "REVIEW_REQUIRED",
]


class OrderLineDTO(BaseModel):
    variant_id: str
    sku: str
    product_name: str
    product_slug: str
    color: str
    size: str
    image: str
    unit_list_price: int
    unit_price: int
    quantity: int
    line_total: int


class RecipientDTO(BaseModel):
    full_name: str
    phone: str


class ShippingAddressDTO(BaseModel):
    street_address: str
    province_name: str = ""
    ward_name: str = ""
    note: str | None = None


class OrderHistoryDTO(BaseModel):
    status: OrderStatus
    from_status: str | None = None
    reason: str | None = None
    at: datetime


class PaymentAttemptDTO(BaseModel):
    id: UUID
    transaction_code: str
    provider: str
    payment_mode: str
    status: PaymentStatus
    expected_amount: int
    paid_amount: int | None
    session_id: str | None
    review_required: bool
    paid_at: datetime | None
    created_at: datetime


class OrderDTO(BaseModel):
    id: UUID
    number: str
    status: OrderStatus
    items: list[OrderLineDTO]
    subtotal: int
    discount_amount: int = 0
    shipping_fee: int
    total: int
    currency: str = "VND"
    voucher_snapshot: dict[str, Any] | None = None
    recipient: RecipientDTO
    shipping_address: ShippingAddressDTO
    email: str
    created_at: datetime
    payment_deadline: str
    payment_method: Literal["stripe", "cod"]
    stripe_mode: Literal["mock", "test"] | None
    payment_status: PaymentStatus
    paid_at: datetime | None
    assigned_staff_id: UUID | None = None
    version: int = 1
    history: list[OrderHistoryDTO]
    payments: list[PaymentAttemptDTO] = Field(default_factory=list)
    checkout_eligible: bool
    cancel_eligible: bool


class OrderPageDTO(BaseModel):
    items: list[OrderDTO]
    page: int
    page_size: int
    total: int


class CheckoutSessionResponse(BaseModel):
    payment_id: UUID
    transaction_code: str
    status: PaymentStatus
    checkout_url: str | None = None
    session_id: str | None = None
    expires_at: datetime | None = None


class OrderTransitionRequest(BaseModel):
    to_status: Literal["CONFIRMED", "PREPARING", "SHIPPING", "COMPLETED"]
    version: int = Field(ge=1)
    reason: str = Field(default="Cập nhật tiến độ xử lý đơn", max_length=255)


class OrderAssignRequest(BaseModel):
    staff_id: UUID | None = None
    version: int = Field(ge=1)
    reason: str = Field(default="Phân công nhân viên xử lý đơn", max_length=255)


class OrderIssueRequest(BaseModel):
    reason: str = Field(min_length=3, max_length=500)


class IssueUpdateRequest(BaseModel):
    status: Literal["IN_REVIEW", "RESOLVED", "CLOSED"]
    resolution: str = Field(min_length=2, max_length=500)
