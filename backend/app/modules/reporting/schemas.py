"""Reporting DTO schemas."""

from __future__ import annotations

from pydantic import BaseModel


class AdminSummaryDTO(BaseModel):
    total_categories: int
    total_brands: int
    total_products: int
    active_products: int
    total_variants: int
    total_on_hand: int
    total_reserved: int
    total_orders: int
    paid_revenue_vnd: int
    active_voucher_releases: int
    issued_vouchers: int
    staff_count: int
    customer_count: int
    open_issues: int
