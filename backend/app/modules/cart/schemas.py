from typing import Annotated, Self

from pydantic import BaseModel, ConfigDict, Field, StrictBool, model_validator

Quantity = Annotated[int, Field(strict=True, ge=1, le=10)]


class CartInput(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


class AddItem(CartInput):
    variant_id: str = Field(min_length=1, max_length=128)
    quantity: Quantity


class MergeItem(CartInput):
    variant_id: str = Field(min_length=1, max_length=128)
    quantity: int = Field(strict=True)
    selected: StrictBool = True


class MergeCart(CartInput):
    items: list[MergeItem] = Field(max_length=500)


class ChangeItem(CartInput):
    quantity: Quantity | None = None
    selected: StrictBool | None = None

    @model_validator(mode="after")
    def require_change(self) -> Self:
        if self.quantity is None and self.selected is None:
            raise ValueError("Cần số lượng hoặc trạng thái chọn.")
        return self


class SelectItems(CartInput):
    selected: StrictBool


class CartLine(BaseModel):
    variant_id: str
    sku: str | None
    product_name: str | None
    product_slug: str | None
    color: str | None
    size: str | None
    image: str | None
    unit_price: int | None
    quantity: int
    selected: bool
    unavailable_reason: str | None
    line_total: int


class RejectedItem(BaseModel):
    variant_id: str
    reason: str


class CartDTO(BaseModel):
    version: int
    items: list[CartLine]
    total_quantity: int
    subtotal: int
    synced_variant_ids: list[str] = Field(default_factory=list)
    rejected: list[RejectedItem] = Field(default_factory=list)
