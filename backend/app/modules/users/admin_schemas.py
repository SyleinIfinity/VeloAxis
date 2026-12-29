from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


class AdminCustomerDTO(BaseModel):
    """Chỉ dữ liệu phục vụ quản lý, không có thông tin xác thực."""

    id: UUID
    customer_code: str
    username: str | None
    full_name: str | None
    email: str | None
    email_verified: bool
    phone: str | None
    status: Literal["ACTIVE", "SUSPENDED", "REVOKED"]
    version: int
    last_login_at: datetime | None
    created_at: datetime


class AdminCustomerPageDTO(BaseModel):
    items: list[AdminCustomerDTO]
    page: int
    page_size: int
    total: int


class UpdateCustomerStatusRequest(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")
    status: Literal["ACTIVE", "SUSPENDED"]
    reason: str = Field(min_length=2, max_length=255)
    version: int = Field(ge=1)
