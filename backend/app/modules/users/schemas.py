from typing import Literal
from uuid import UUID

from pydantic import BaseModel, Field


class DefaultAddress(BaseModel):
    id: UUID
    address_line: str
    province_code: str
    province_name: str
    ward_code: str
    ward_name: str


class UserMe(BaseModel):
    id: UUID
    username: str
    full_name: str | None
    has_password: bool
    linked_providers: list[Literal["google", "facebook"]]
    email: str | None
    email_verified: bool
    phone: str
    role: Literal["CUSTOMER", "STAFF", "ADMIN"]
    status: Literal["ACTIVE", "SUSPENDED"]
    avatar_url: str | None
    default_address: DefaultAddress | None


class UpdateMeRequest(BaseModel):
    full_name: str | None = Field(default=None, max_length=120)
    phone: str | None = Field(default=None, max_length=30)
    email: str | None = Field(default=None, max_length=255)
