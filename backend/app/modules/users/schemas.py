from typing import Literal
from uuid import UUID

from pydantic import BaseModel, Field


class DefaultAddress(BaseModel):
    id: UUID
    recipient_name: str | None = None
    recipient_phone: str | None = None
    address_line: str
    province_code: str
    province_name: str
    ward_code: str
    ward_name: str


class UserMe(BaseModel):
    """Customer profile response (A01 · khach_hang)."""

    id: UUID
    customer_code: str
    user_code: str
    username: str
    full_name: str | None
    has_password: bool
    linked_providers: list[Literal["google", "facebook"]]
    email: str | None
    email_verified: bool
    phone: str
    role: Literal["CUSTOMER"] = "CUSTOMER"
    status: Literal["ACTIVE", "SUSPENDED", "REVOKED"]
    version: int
    avatar_url: str | None
    default_address: DefaultAddress | None


class InternalMe(BaseModel):
    """Internal Staff/Admin profile response (G02 · tai_khoan_noi_bo)."""

    id: UUID
    employee_code: str
    username: str
    full_name: str
    email: str
    email_verified: bool
    phone: str
    role: Literal["STAFF", "ADMIN"]
    status: Literal["INVITED", "ACTIVE", "SUSPENDED", "REVOKED"]
    version: int
    avatar_url: str | None


class UpdateAvatarRequest(BaseModel):
    asset_id: UUID | None


class UpdateMeRequest(BaseModel):
    full_name: str | None = Field(default=None, max_length=150)
    phone: str | None = Field(default=None, max_length=20)
    email: str | None = Field(
        default=None,
        max_length=254,
        description="Chỉ bổ sung lần đầu. Không thể đổi hoặc xóa email đã lưu.",
    )
