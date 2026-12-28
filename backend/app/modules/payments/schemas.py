from typing import Literal
from uuid import UUID

from pydantic import AwareDatetime, BaseModel, ConfigDict, Field


class PaymentWebhookEventRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    version: Literal[1]
    request_id: str = Field(min_length=1)
    provider: Literal["STRIPE"]
    environment: str = Field(min_length=1)
    provider_event_id: str = Field(min_length=1)
    event_type: str = Field(min_length=1)
    object_id: str = Field(min_length=1)
    order_id: UUID | None = None
    payment_id: UUID | None = None
    session_id: str | None = Field(default=None, min_length=1)
    intent_id: str | None = Field(default=None, min_length=1)
    amount_total: int | None = Field(default=None, ge=0, strict=True)
    currency: str | None = Field(default=None, min_length=3, max_length=3)
    payment_status: str | None = Field(default=None, min_length=1)
    payment_mode: Literal["TEST"]
    event_created_at: AwareDatetime
