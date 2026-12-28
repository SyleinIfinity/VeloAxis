from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field

DeliveryStatus = Literal[
    "PENDING",
    "SENDING",
    "PROVIDER_ACCEPTED",
    "FAILED_PERMANENT",
    "OUTCOME_UNKNOWN",
    "CANCELLED",
]


class Page[T](BaseModel):
    items: list[T]
    total: int
    page: int
    page_size: int


class DeliveryDTO(BaseModel):
    id: UUID
    event_type: str
    status: DeliveryStatus
    recipient: str
    order_id: UUID | None
    voucher_id: UUID | None
    attempt_count: int
    last_error_code: str | None
    provider_message_id: str | None
    accepted_at: datetime | None
    created_at: datetime
    next_attempt_at: datetime


class AttemptDTO(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    attempt_no: int
    status: str
    provider_message_id: str | None
    error_code: str | None
    started_at: datetime
    finished_at: datetime | None


class NotificationDTO(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    event_type: str
    title: str
    body: str
    target_path: str
    read_at: datetime | None
    created_at: datetime


class MarkReadInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    read: Literal[True] = True


class RetryInput(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    reason: str = Field(
        default="Gửi lại lần gửi đã xác nhận thất bại", min_length=1, max_length=255
    )
