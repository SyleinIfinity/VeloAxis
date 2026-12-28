"""Chatbot request and response schemas."""

from __future__ import annotations

from datetime import datetime
from typing import Any
from uuid import UUID

from pydantic import BaseModel, Field


class ChatRequest(BaseModel):
    session_id: UUID | None = None
    message: str = Field(min_length=1, max_length=1000)
    request_id: str | None = Field(default=None, max_length=100)


class ChatProductCard(BaseModel):
    product_code: str
    slug: str
    name: str
    list_price: int
    in_stock: bool
    image: str | None
    voucher_label: str | None = None


class ChatResponse(BaseModel):
    session_id: UUID
    reply: str
    products: list[ChatProductCard] = Field(default_factory=list)
    stats: dict[str, Any] | None = None
    sources: list[str] = Field(default_factory=list)
    queried_at: datetime


class ChatHistoryMessage(BaseModel):
    id: int
    role: str
    content: str
    references: Any = None
    created_at: datetime
