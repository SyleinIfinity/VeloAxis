from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel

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
    unit_price: int
    quantity: int
    line_total: int


class RecipientDTO(BaseModel):
    full_name: str
    phone: str


class ShippingAddressDTO(BaseModel):
    country: Literal["VN"] = "VN"
    province: str = ""
    ward: str = ""
    street_address: str


class OrderHistoryDTO(BaseModel):
    status: OrderStatus
    at: datetime


class OrderDTO(BaseModel):
    id: UUID
    number: str
    status: OrderStatus
    items: list[OrderLineDTO]
    subtotal: int
    shipping_fee: int
    total: int
    currency: Literal["VND"] = "VND"
    recipient: RecipientDTO
    shipping_address: ShippingAddressDTO
    email: str
    created_at: datetime
    payment_deadline: str
    payment_status: PaymentStatus
    payment_method: Literal["stripe", "cod"]
    stripe_mode: str | None
    paid_at: datetime | None
    history: list[OrderHistoryDTO]
    checkout_eligible: bool
    cancel_eligible: bool


class OrderPageDTO(BaseModel):
    items: list[OrderDTO]
    page: int
    page_size: int
    total: int
