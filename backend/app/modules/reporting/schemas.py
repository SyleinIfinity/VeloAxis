"""Backoffice reporting contract. Only business dates use the store time zone."""

from __future__ import annotations

import re
from datetime import date, datetime
from typing import Literal
from zoneinfo import ZoneInfo

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from app.modules.inventory.schemas import StockAvailabilityDTO

STORE_TIME = ZoneInfo("Asia/Ho_Chi_Minh")
PaymentMethod = Literal["STRIPE", "COD"]


class ReportQuery(BaseModel):
    model_config = ConfigDict(extra="forbid", populate_by_name=True)

    start: date | None = Field(
        None, alias="from", description="Ngày đầu kỳ theo giờ Việt Nam."
    )
    end: date | None = Field(
        None, alias="to", description="Ngày kết thúc, không tính ngày này."
    )
    group_by: Literal["day", "month", "year"] = "month"
    payment_mode: Literal["TEST", "LIVE"] = "TEST"
    threshold: int = Field(3, ge=1, le=2_147_483_647)
    top_n: int = Field(10, ge=1, le=100)

    @field_validator("start", "end", mode="before")
    @classmethod
    def date_only(cls, value: object) -> object:
        if isinstance(value, str) and not re.fullmatch(
            r"[0-9]{4}-[0-9]{2}-[0-9]{2}", value
        ):
            raise ValueError("Ngày phải theo định dạng YYYY-MM-DD.")
        return value

    @model_validator(mode="after")
    def valid_window(self) -> ReportQuery:
        if (self.start is None) != (self.end is None):
            raise ValueError("Cần nhập đủ ngày bắt đầu và ngày kết thúc.")
        if self.start and self.end and self.start >= self.end:
            raise ValueError("Ngày bắt đầu phải trước ngày kết thúc.")
        return self


class RevenueDTO(BaseModel):
    method: PaymentMethod
    paid_orders: int
    paid_revenue_vnd: int


class RevenueBucketDTO(RevenueDTO):
    period_start: date
    subtotal_vnd: int
    discount_vnd: int
    shipping_vnd: int


class TopProductDTO(BaseModel):
    product_code: str
    product_name: str
    units_sold: int
    paid_orders: int
    subtotal_vnd: int


class VoucherReportDTO(BaseModel):
    release_code: str
    issued: int
    used: int
    paid_discount_vnd: int


class StaffPerformanceDTO(BaseModel):
    employee_code: str
    completed: int
    cancelled: int


class AdminSummaryDTO(BaseModel):
    # Period metadata applies to orders, receipts, staff outcomes and voucher events.
    filters: ReportQuery
    timezone: str
    as_of: datetime
    total_orders: int
    orders_by_status: dict[str, int]
    cancelled_orders: int
    cancellation_rate_pct: float | None
    paid_orders: int
    paid_revenue_vnd: int
    subtotal_vnd: int
    discount_vnd: int
    shipping_vnd: int
    revenue_by_method: list[RevenueDTO]
    revenue_series: list[RevenueBucketDTO]
    top_products: list[TopProductDTO]
    issued_vouchers: int
    used_vouchers: int
    paid_voucher_discount_vnd: int
    voucher_performance: list[VoucherReportDTO]
    staff_performance: list[StaffPerformanceDTO]

    # Current snapshots, not historical reconstructions.
    total_categories: int
    total_brands: int
    total_products: int
    active_products: int
    total_variants: int
    total_on_hand: int
    total_reserved: int
    low_stock_skus: int
    low_stock_items: list[StockAvailabilityDTO]
    out_of_stock_skus: int
    active_voucher_releases: int
    staff_count: int
    customer_count: int
    open_issues: int
