"""Inventory module schemas (C01 inventories & C05 stock_movements)."""

from __future__ import annotations

from pydantic import BaseModel, ConfigDict, Field


class StaffInventoryDTO(BaseModel):
    variant_id: str
    sku: str
    product_id: str
    product_code: str
    product_name: str
    on_hand: int
    reserved: int
    available: int
    version: int


class StockAdjustmentRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    delta_on_hand: int = Field(ge=-100000, le=100000)
    reason: str = Field(min_length=3, max_length=200)
    idempotency_key: str = Field(min_length=8, max_length=120)


class InventoryAdjustmentDTO(BaseModel):
    id: str
    on_hand: int
    reserved: int
    available: int
    version: int
    movement_code: str | None = None
