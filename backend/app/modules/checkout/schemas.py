from typing import Literal
from uuid import UUID

from pydantic import BaseModel, Field


class CheckoutItemInput(BaseModel):
    variant_id: str
    quantity: int = Field(ge=1, le=50)
    expected_unit_price: int | None = None


class ShippingAddressInput(BaseModel):
    country: str = "VN"
    province_code: str = ""
    province_name: str = ""
    ward_code: str = ""
    ward_name: str = ""
    street_address: str = Field(min_length=3, max_length=300)
    note: str | None = Field(default=None, max_length=255)


class CheckoutQuoteRequest(BaseModel):
    items: list[CheckoutItemInput] = Field(min_length=1)
    shipping_address: ShippingAddressInput | None = None
    voucher_id: UUID | None = None


class QuoteLineDTO(BaseModel):
    variant_id: str
    sku: str
    product_id: str
    product_slug: str
    product_name: str
    color: str | None
    size: str | None
    image: str | None
    unit_list_price: int
    quantity: int
    line_total: int
    in_stock: bool


class CheckoutQuoteResponse(BaseModel):
    lines: list[QuoteLineDTO]
    eligible_subtotal: int
    subtotal: int
    discount_amount: int
    shipping_fee: int
    total: int
    currency: str = "VND"
    voucher_applied: bool = False
    voucher_reason: str | None = None
    voucher_reason_code: str | None = None


class RecipientInput(BaseModel):
    full_name: str = Field(min_length=2, max_length=150)
    phone: str = Field(min_length=6, max_length=20)
    email: str | None = Field(default=None, max_length=254)


class CreateOrderRequest(BaseModel):
    items: list[CheckoutItemInput] = Field(min_length=1)
    recipient: RecipientInput
    shipping_address: ShippingAddressInput
    voucher_id: UUID | None = None
    expected_discount_amount: int | None = None
    expected_total: int | None = None
    payment_method: Literal["STRIPE", "COD", "stripe", "cod"] = "STRIPE"
