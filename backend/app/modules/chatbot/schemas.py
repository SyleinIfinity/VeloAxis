from datetime import datetime
from typing import Any, Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field

from app.modules.reporting.schemas import ReportQuery


class ChatRequest(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)
    session_id: UUID | None = None
    message: str = Field(min_length=1, max_length=1000)
    request_id: str | None = Field(default=None, min_length=1, max_length=100)


class AdminChatRequest(ChatRequest):
    report: ReportQuery | None = None


class ChatProductCard(BaseModel):
    product_code: str
    slug: str
    name: str
    list_price: int
    in_stock: bool | None
    image: str | None
    voucher_label: str | None = None
    variant_id: str | None = None
    color: str | None = None
    size: str | None = None
    release_id: UUID | None = None


class ChatResponse(BaseModel):
    session_id: UUID
    reply: str
    products: list[ChatProductCard] = Field(default_factory=list)
    destination: (
        Literal["/account/orders", "/account/vouchers", "/promotions"] | None
    ) = None
    stats: dict[str, Any] | None = None
    sources: list[str] = Field(default_factory=list)
    queried_at: datetime


class ChatHistoryMessage(BaseModel):
    id: int
    role: str
    content: str
    references: dict[str, Any] | list[Any] | None = None
    created_at: datetime
