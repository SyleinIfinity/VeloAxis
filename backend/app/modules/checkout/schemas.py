from typing import Literal, Self
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, model_validator


class CheckoutItemInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    variant_id: str = Field(min_length=1)
    quantity: int = Field(strict=True, ge=1, le=50)
    expected_unit_price: int | None = None


class ShippingAddressInput(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")
    country: Literal["VN"] = "VN"
    province_code: str = Field(pattern=r"^[0-9]{2}$")
    province_name: str = ""
    ward_code: str = Field(pattern=r"^[0-9]{5}$")
    ward_name: str = ""
    street_address: str = Field(min_length=3, max_length=300)
    note: str | None = Field(default=None, max_length=255)


class CheckoutQuoteRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    address_id: UUID | None = None
    cart_version: int | None = Field(default=None, ge=0, strict=True)

    @model_validator(mode="after")
    def address_source(self) -> Self:
        if self.address_id and self.shipping_address:
            raise ValueError("Chỉ chọn một nguồn địa chỉ.")
        return self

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
    address_version: str | None = Field(
        default=None, description="Phiên bản người nhận và nơi giao của address_id."
    )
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
    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")
    full_name: str = Field(min_length=2, max_length=150)
    phone: str = Field(min_length=6, max_length=20)


class CreateOrderRequest(CheckoutQuoteRequest):
    recipient: RecipientInput | None = None
    address_version: str | None = Field(
        default=None,
        pattern="^[a-f0-9]{64}$",
        description="Gửi nguyên phiên bản báo giá khi dùng address_id.",
    )

    @model_validator(mode="after")
    def recipient_source(self) -> Self:
        if self.address_id is None and (
            not self.recipient or not self.shipping_address
        ):
            raise ValueError("Thiếu người nhận hoặc địa chỉ giao hàng.")
        if self.address_id and self.recipient:
            raise ValueError("Không ghi đè người nhận của địa chỉ đã lưu.")
        if self.address_version and not self.address_id:
            raise ValueError("Chỉ dùng phiên bản cho địa chỉ đã lưu.")
        return self

    expected_discount_amount: int | None = None
    expected_total: int | None = None
    payment_method: Literal["STRIPE", "COD", "stripe", "cod"] = "STRIPE"
