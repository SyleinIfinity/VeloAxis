"""Public HTTP types and validated filters for the stock ledger."""

from __future__ import annotations

from typing import Literal
from uuid import UUID

from pydantic import AwareDatetime, BaseModel, ConfigDict, Field, model_validator

StockLevel = Literal["OUT_OF_STOCK", "LOW_STOCK", "IN_STOCK"]
MovementKind = Literal["IMPORT", "ADJUST", "RESERVE", "RELEASE", "CONSUME"]
MAX_STOCK = 2_147_483_647
MAX_ADJUSTMENT = 100_000
StocktakeStatus = Literal["PENDING", "APPROVED", "REJECTED"]
STOCKTAKE_CODE_PATTERN = r"^[Pp][Kk][Kk]-[0-9]{6,19}$"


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
    stocktake_code: str | None = Field(None, pattern=STOCKTAKE_CODE_PATTERN)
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
    stocktake_code: str | None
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
    delta_on_hand: int = Field(ge=-MAX_ADJUSTMENT, le=MAX_ADJUSTMENT, strict=True)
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


class StocktakeQuery(PageQuery):
    status: StocktakeStatus | None = None
    stocktake_code: str | None = Field(None, pattern=STOCKTAKE_CODE_PATTERN)


class StocktakeCount(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    variant_id: str = Field(min_length=1, max_length=200)
    expected_version: int = Field(ge=1, le=MAX_STOCK, strict=True)
    counted_on_hand: int = Field(ge=0, le=MAX_STOCK, strict=True)


class SubmitStocktake(StockWriteRequest):
    items: list[StocktakeCount] = Field(min_length=1, max_length=100)

    @model_validator(mode="after")
    def distinct_variants(self) -> SubmitStocktake:
        if len({line.variant_id for line in self.items}) != len(self.items):
            raise ValueError("Mỗi SKU chỉ được xuất hiện một lần trong phiếu.")
        return self


class ReviewStocktake(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    decision: Literal["APPROVE", "REJECT"]
    note: str | None = Field(None, min_length=3, max_length=200)

    @model_validator(mode="after")
    def require_rejection_reason(self) -> ReviewStocktake:
        if self.decision == "REJECT" and not self.note:
            raise ValueError("Cần nêu lý do từ chối phiếu kiểm kê.")
        return self


class StocktakeSummary(BaseModel):
    id: UUID
    stocktake_code: str
    status: StocktakeStatus
    reason: str
    submitter_code: str
    submitter_name: str
    submitted_at: AwareDatetime
    reviewer_code: str | None
    reviewer_name: str | None
    reviewed_at: AwareDatetime | None
    review_note: str | None
    item_count: int
    changed_count: int


class StocktakeLine(StocktakeCount):
    sku: str
    product_name: str
    on_hand: int
    reserved: int
    delta_on_hand: int
    stale: bool
    movement_code: str | None


class StocktakeDetail(StocktakeSummary):
    items: list[StocktakeLine]
