"""Domain E (E01–E05) Voucher Pydantic schemas (PR #27 Định + ERD v7 business codes)."""

from __future__ import annotations

from datetime import datetime
from typing import Any, Literal, Self
from uuid import UUID

from pydantic import AwareDatetime, BaseModel, ConfigDict, Field, model_validator

VoucherStatus = Literal["AVAILABLE", "HELD", "USED", "EXPIRED"]
ReleaseStatus = Literal["DRAFT", "SCHEDULED", "ACTIVE", "PAUSED", "ENDED"]
Channel = Literal["PUBLIC", "TARGETED"]


class Input(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


class ProgramInput(Input):
    name: str = Field(min_length=1, max_length=160)
    description: str = Field(default="", max_length=10000)
    discount_type: Literal["FIXED", "PERCENT"]
    discount_value: int = Field(gt=0, le=9_000_000_000_000)
    max_discount_amount: int | None = Field(default=None, gt=0, le=9_000_000_000_000)
    min_spend_amount: int = Field(default=0, ge=0, le=9_000_000_000_000)
    scope_type: Literal["ALL", "CATEGORY", "PRODUCT", "VARIANT"] = "ALL"
    scope_ids: list[str] = Field(default_factory=list, max_length=500)

    @model_validator(mode="after")
    def valid_rules(self) -> Self:
        if self.discount_type == "PERCENT":
            if self.discount_value > 100 or self.max_discount_amount is None:
                raise ValueError("Giảm phần trăm cần mức 1–100 và trần giảm dương.")
        elif self.max_discount_amount is not None:
            raise ValueError("Giảm tiền mặt không dùng trần giảm.")
        if (self.scope_type == "ALL") != (not self.scope_ids):
            raise ValueError("Phạm vi ALL phải rỗng; phạm vi khác phải có ID.")
        if len(set(self.scope_ids)) != len(self.scope_ids) or any(
            not x.strip() for x in self.scope_ids
        ):
            raise ValueError("ID phạm vi không được rỗng hoặc trùng.")
        return self


class ProgramPatch(Input):
    version: int = Field(ge=1)
    archived: bool | None = None
    name: str | None = Field(default=None, min_length=1, max_length=160)
    description: str | None = Field(default=None, max_length=10000)
    discount_type: Literal["FIXED", "PERCENT"] | None = None
    discount_value: int | None = Field(default=None, gt=0, le=9_000_000_000_000)
    max_discount_amount: int | None = Field(default=None, gt=0, le=9_000_000_000_000)
    min_spend_amount: int | None = Field(default=None, ge=0, le=9_000_000_000_000)
    scope_type: Literal["ALL", "CATEGORY", "PRODUCT", "VARIANT"] | None = None
    scope_ids: list[str] | None = Field(default=None, max_length=500)


class ProgramDTO(ProgramInput):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    program_code: str
    version: int
    archived_at: datetime | None


class ReleaseInput(Input):
    title: str = Field(min_length=1, max_length=160)
    channel: Channel
    promo_code: str | None = Field(default=None, max_length=64)
    starts_at: AwareDatetime
    ends_at: AwareDatetime
    quota: int = Field(gt=0, le=1_000_000)
    assigned_staff_id: UUID | None = None

    @model_validator(mode="after")
    def valid_window(self) -> Self:
        if self.starts_at >= self.ends_at:
            raise ValueError("Ngày kết thúc phải sau ngày bắt đầu.")
        if self.promo_code == "":
            self.promo_code = None
        if self.channel == "TARGETED" and self.promo_code is not None:
            raise ValueError("Đợt tặng riêng (TARGETED) không được gắn mã quảng bá.")
        return self


class ReleasePatch(Input):
    version: int = Field(ge=1)
    title: str | None = Field(default=None, min_length=1, max_length=160)
    channel: Channel | None = None
    promo_code: str | None = Field(default=None, max_length=64)
    starts_at: AwareDatetime | None = None
    ends_at: AwareDatetime | None = None
    quota: int | None = Field(default=None, gt=0, le=1_000_000)
    assigned_staff_id: UUID | None = None


class VersionInput(Input):
    version: int = Field(ge=1)


class AssignmentInput(VersionInput):
    assigned_staff_id: UUID | None


class TransitionInput(VersionInput):
    reason: str = Field(min_length=1, max_length=1000)


class AudienceInput(Input):
    starts_at: AwareDatetime
    ends_at: AwareDatetime
    min_completed_orders: int = Field(default=1, ge=1)
    min_total_spent: int = Field(default=0, ge=0)

    @model_validator(mode="after")
    def valid_window(self) -> Self:
        if self.starts_at >= self.ends_at:
            raise ValueError("Khoảng thời gian không hợp lệ.")
        return self


class PublishInput(VersionInput):
    customer_ids: list[UUID] = Field(default_factory=list, max_length=10000)
    audience_filter: AudienceInput | None = None


class ScopeItem(BaseModel):
    id: str
    name: str


class ScopeDTO(BaseModel):
    scope_type: Literal["ALL", "CATEGORY", "PRODUCT", "VARIANT"]
    scope_ids: list[str]
    items: list[ScopeItem] = Field(default_factory=list)


class RuleDTO(BaseModel):
    discount_type: Literal["FIXED", "PERCENT"]
    discount_value: int
    max_discount_amount: int | None
    min_spend_amount: int


class PromotionDTO(BaseModel):
    id: UUID
    code: str
    promo_code: str | None = None
    title: str
    program_name: str
    description: str
    rule: RuleDTO
    scope: ScopeDTO
    starts_at: datetime
    ends_at: datetime
    quota: int
    issued_count: int
    remaining_quota: int
    claimed_by_me: bool = False
    my_voucher_status: VoucherStatus | None = None
    applicable_variants: list[ScopeItem] = Field(default_factory=list)
    applicable_variants_total: int = 0


class WalletVoucherDTO(BaseModel):
    id: UUID
    voucher_code: str
    release_id: UUID
    title: str
    channel: Channel
    status: VoucherStatus
    starts_at: datetime
    expires_at: datetime
    rule: RuleDTO
    scope: ScopeDTO
    order_id: UUID | None = None


class ReleaseDTO(BaseModel):
    id: UUID
    code: str
    release_code: str
    promo_code: str | None = None
    program_id: UUID
    title: str
    channel: Channel
    status: ReleaseStatus
    version: int
    starts_at: datetime
    ends_at: datetime
    quota: int
    issued_count: int
    assigned_staff_id: UUID | None
    rule_snapshot: dict[str, Any]
    scope_snapshot: dict[str, Any]
    held_count: int = 0
    used_count: int = 0
    expired_count: int = 0
    recipient_total: int = 0
    selected_count: int = 0
    skipped_count: int = 0
    recipients: list[dict[str, Any]] = Field(default_factory=list)


class RecipientDTO(BaseModel):
    customer_id: UUID
    status: str
    reason: str | None
    email: str | None
    voucher_id: UUID | None
    voucher_code: str | None
    delivery_id: UUID | None
    mail_status: str | None
    attempts: int | None
    last_error_code: str | None


class BasketItem(Input):
    variant_id: str = Field(min_length=1, max_length=200)
    quantity: int = Field(gt=0, le=999)


class ValidateInput(Input):
    voucher_id: UUID
    items: list[BasketItem] = Field(min_length=1, max_length=100)


class ValidationDTO(BaseModel):
    eligible: bool
    eligible_subtotal: int = 0
    discount_amount: int = 0
    reason: str | None = None


class Page[T](BaseModel):
    items: list[T]
    total: int
    page: int
    page_size: int


class WalletPage(Page[WalletVoucherDTO]):
    counts: dict[str, int]


class AudienceCustomerDTO(BaseModel):
    id: UUID
    customer_code: str
    name: str | None
    email: str
    completed_orders: int
    total_spent: int


class AudiencePreviewDTO(BaseModel):
    items: list[AudienceCustomerDTO]
    total: int
    quota: int
    over_quota: bool
