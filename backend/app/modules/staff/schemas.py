"""ERD v7 · Admin manages internal Staff accounts & one-time invitations (G02, G03, G04, G05, D03, C07, F05)."""

from __future__ import annotations

from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.modules.users.phone import normalize_vn_phone


class StaffDTO(BaseModel):
    id: UUID
    employee_code: str
    user_code: str
    username: str
    full_name: str
    email: str
    phone: str | None
    role: Literal["STAFF", "ADMIN"]
    status: Literal["INVITED", "ACTIVE", "SUSPENDED", "REVOKED"]
    version: int
    invitation_expires_at: datetime | None = None
    invitation_status: Literal["PENDING", "EXPIRED", "ACTIVATED", "REVOKED"] | None = (
        None
    )
    activation_token_preview: str | None = None
    created_at: datetime


class StaffPageDTO(BaseModel):
    items: list[StaffDTO]
    page: int
    page_size: int
    total: int


class CreateStaffRequest(BaseModel):
    full_name: str = Field(min_length=2, max_length=150)
    username: str = Field(min_length=3, max_length=50)
    email: str = Field(min_length=5, max_length=254)
    phone: str | None = Field(default=None, max_length=20)

    @field_validator("phone")
    @classmethod
    def vietnamese_phone(cls, value: str | None) -> str | None:
        return normalize_vn_phone(value) if value and value.strip() else None


class UpdateStaffStatusRequest(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    status: Literal["ACTIVE", "SUSPENDED", "REVOKED"]
    reason: str = Field(min_length=2, max_length=255)
    version: int = Field(ge=1)


class ActivateStaffRequest(BaseModel):
    token: str = Field(min_length=10, max_length=255)
    password: str = Field(min_length=8, max_length=128)
    confirm_password: str = Field(min_length=8, max_length=128)
