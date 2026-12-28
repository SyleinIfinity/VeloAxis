"""Public HTTP types and validated filters for the stock ledger."""

from __future__ import annotations

from typing import Literal
from uuid import UUID

from pydantic import AwareDatetime, BaseModel, ConfigDict, Field, model_validator

StockLevel = Literal["OUT_OF_STOCK", "LOW_STOCK", "IN_STOCK"]
MovementKind = Literal["IMPORT", "ADJUST", "RESERVE", "RELEASE", "CONSUME"]
MAX_STOCK = 2_147_483_647


class PageQuery(BaseModel):
    model_config = ConfigDict(
        extra="forbid", str_strip_whitespace=True, populate_by_name=True
    )

    page: int = Field(1, ge=1, le=MAX_STOCK)
    page_size: int = Field(20, ge=1, le=100)


class InventoryQuery(PageQuery):
    # The established Staff panel reads a single array without pagination controls.
    page_size: int = Field(100, ge=1, le=100)
    q: str = Field("", max_length=200)
    stock_status: StockLevel | None = None
    threshold: int = Field(3, ge=1, le=MAX_STOCK)


class StockAvailabilityDTO(BaseModel):
    sku: str
    product_code: str
    product_name: str
    available: int


class StaffInventoryDTO(StockAvailabilityDTO):
    variant_id: str
    product_id: str
    on_hand: int
    reserved: int
    version: int


class ReservationDTO(BaseModel):
    order_id: UUID
    order_code: str
    sku: str
    quantity: int
    reserved_at: AwareDatetime
    expires_at: AwareDatetime


class MovementQuery(PageQuery):
    movement_code: str | None = Field(None, pattern=r"^[Bb][Dd][Kk]-[0-9]{6,19}$")
    sku: str | None = Field(None, min_length=1, max_length=80)
    order_code: str | None = Field(None, pattern=r"^[Vv][Aa]-[0-9]{6,19}$")
    kind: MovementKind | None = None
    start: AwareDatetime | None = Field(None, alias="from")
    end: AwareDatetime | None = Field(None, alias="to")

    @model_validator(mode="after")
    def valid_period(self) -> MovementQuery:
        if self.start and self.end and self.start >= self.end:
            raise ValueError("Thời điểm bắt đầu phải trước thời điểm kết thúc.")
        for code in (self.movement_code, self.order_code):
            if code and not 1 <= int(code.split("-")[1]) <= 2**63 - 1:
                raise ValueError("Mã tra cứu không hợp lệ.")
        return self


class MovementDTO(BaseModel):
    movement_code: str
    variant_id: str
    sku: str
    order_code: str | None
    kind: MovementKind
    delta_on_hand: int
    delta_reserved: int
    reason: str
    employee_code: str | None
    actor_name: str | None
    created_at: AwareDatetime


class StockWriteRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    reason: str = Field(min_length=3, max_length=200)
    idempotency_key: str = Field(min_length=8, max_length=120)


class StockAdjustmentRequest(StockWriteRequest):
    delta_on_hand: int = Field(ge=-100000, le=100000, strict=True)
    # Delta-only adjustments from the existing Backoffice remain valid.
    expected_version: int | None = Field(None, ge=1, le=MAX_STOCK, strict=True)
    counted_on_hand: int | None = Field(None, ge=0, le=MAX_STOCK, strict=True)

    @model_validator(mode="after")
    def require_count_version(self) -> StockAdjustmentRequest:
        if self.counted_on_hand is not None and self.expected_version is None:
            raise ValueError("Cần phiên bản tồn kho khi xác nhận kiểm kê.")
        return self


class StockCountPreviewDTO(BaseModel):
    variant_id: str
    expected_version: int
    on_hand: int
    reserved: int
    counted_on_hand: int
    delta_on_hand: int
    can_adjust: bool


class InventoryAdjustmentDTO(BaseModel):
    id: str
    on_hand: int
    reserved: int
    available: int
    version: int
    movement_code: str | None = None
