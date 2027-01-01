from datetime import datetime
from typing import Any, Literal
from uuid import UUID

from pydantic import AwareDatetime, BaseModel, ConfigDict, Field, StrictInt

from app.modules.notifications.schemas import DeliveryDTO, Page

OrderStatus = Literal[
    "PENDING_PAYMENT",
    "CONFIRMED",
    "PREPARING",
    "SHIPPING",
    "COMPLETED",
    "RETURNED",
    "CANCELLED",
    "EXPIRED",
]
OrderStatusGroup = Literal["history"]

PaymentStatus = Literal[
    "CREATING",
    "PENDING",
    "PROCESSING",
    "SUCCEEDED",
    "REFUNDED",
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
    event_kind: str | None = None
    status: OrderStatus
    from_status: str | None = None
    reason: str | None = None
    at: datetime


class InternalHistoryDTO(OrderHistoryDTO):
    actor_type: str
    internal_account_id: UUID | None
    internal_note: str | None
    details: dict[str, Any] | None


class PaymentAttemptDTO(BaseModel):
    intent_id: str | None
    review_reason: str | None
    last_error_code: str | None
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


class OrderView(BaseModel):
    id: UUID
    number: str
    status: OrderStatus
    items: list[OrderLineDTO]
    subtotal: int
    discount_amount: int = 0
    shipping_fee: int
    total: int
    currency: str = "VND"
    recipient: RecipientDTO
    shipping_address: ShippingAddressDTO
    created_at: datetime
    payment_method: Literal["stripe", "cod"]
    payment_status: PaymentStatus

    version: int = 1


class StaffOrderDTO(OrderView):
    history: list[InternalHistoryDTO]


class OrderDTO(OrderView):
    email: str
    payment_deadline: str
    paid_at: datetime | None
    stripe_mode: Literal["mock", "test"] | None
    history: list[OrderHistoryDTO]
    checkout_eligible: bool
    cancel_eligible: bool


class RefundDTO(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    payment_id: UUID
    requested_by: UUID
    refund_id: str | None
    amount: int
    status: str
    history: list[dict[str, Any]]
    reason: str


class AdminOrderDTO(OrderDTO):
    customer_id: UUID
    assigned_staff_id: UUID | None
    voucher_snapshot: dict[str, Any] | None
    settled_payment_id: UUID | None
    history: list[InternalHistoryDTO]
    payments: list[PaymentAttemptDTO]
    refunds: list[RefundDTO] = Field(default_factory=list)
    deliveries: Page[DeliveryDTO] | None = None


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


class AdminOrderPageDTO(OrderPageDTO):
    items: list[AdminOrderDTO]


class StaffOrderPageDTO(BaseModel):
    items: list[StaffOrderDTO]
    page: int
    page_size: int
    total: int


class ReasonInput(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    reason: str = Field(min_length=1, max_length=255)


class InternalReason(ReasonInput):
    internal_note: str | None = Field(default=None, max_length=255)


class CODConfirmation(BaseModel):
    model_config = ConfigDict(extra="forbid")
    paid_amount: int = Field(strict=True, gt=0)
    paid_at: AwareDatetime | None = None


class DeliveryFailure(InternalReason):
    version: int = Field(ge=1)
    action: Literal["REDELIVER", "RETURN"]


class ReturnInspection(InternalReason):
    version: int = Field(ge=1)
    received: dict[str, StrictInt] = Field(min_length=1)
    sellable: dict[str, StrictInt]


class OrderTransitionRequest(InternalReason):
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
