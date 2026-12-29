import re
from datetime import UTC, datetime
from typing import Literal, cast
from uuid import UUID

from fastapi import HTTPException, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.modules.auth import repository as auth_repo
from app.modules.users import repository as user_repo
from app.modules.users.account_service import get_default_address
from app.modules.users.models import Customer, InternalAccount
from app.modules.users.phone import normalize_vn_phone
from app.modules.users.schemas import (
    DefaultAddress,
    InternalMe,
    UpdateMeRequest,
    UserMe,
)

_EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
_USERNAME_RE = re.compile(r"^[a-z0-9._-]+$")


def normalize_username(value: str) -> str:
    cleaned = value.strip().lower()
    if len(cleaned) < 3 or len(cleaned) > 50 or not _USERNAME_RE.match(cleaned):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Tên đăng nhập phải từ 3–50 ký tự (chữ thường, số, ., _, -).",
        )
    return cleaned


def normalize_full_name(value: str) -> str:
    cleaned = " ".join(value.strip().split())
    if len(cleaned) < 2 or len(cleaned) > 150:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Họ và tên phải có ít nhất 2 ký tự.",
        )
    return cleaned


def normalize_email(value: str) -> str:
    cleaned = value.strip().lower()
    if len(cleaned) > 254 or not _EMAIL_RE.match(cleaned):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Địa chỉ email không hợp lệ.",
        )
    return cleaned


def normalize_phone(value: str) -> str:
    """Chuỗi rỗng nghĩa là bỏ số điện thoại."""
    if not value.strip():
        return ""
    try:
        return normalize_vn_phone(value)
    except ValueError as error:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT, detail=str(error)
        ) from None


def build_customer_me(
    db: Session,
    customer: Customer,
    *,
    avatar_url: str | None = None,
    default_address: DefaultAddress | None = None,
) -> UserMe:
    resolved_avatar = (
        avatar_url
        if avatar_url is not None
        else (
            f"/api/v1/media/{customer.avatar_asset_id}/raw"
            if customer.avatar_asset_id
            else None
        )
    )
    return UserMe(
        id=customer.id,
        customer_code=customer.customer_code,
        user_code=customer.customer_code,
        username=customer.username or "",
        full_name=customer.full_name,
        has_password=customer.password_hash is not None,
        linked_providers=cast(
            list[Literal["google", "facebook"]],
            [p.lower() for p in auth_repo.providers_for(db, customer.id)],
        ),
        email=customer.email,
        email_verified=bool(customer.email_verified_at and customer.email),
        phone=customer.phone or "",
        role="CUSTOMER",
        status=cast(Literal["ACTIVE", "SUSPENDED", "REVOKED"], customer.status),
        version=customer.version,
        avatar_url=resolved_avatar,
        default_address=default_address,
    )


def get_me(db: Session, customer: Customer) -> UserMe:
    return build_customer_me(
        db,
        customer,
        default_address=get_default_address(db, customer.id),
    )


def build_internal_me(account: InternalAccount) -> InternalMe:
    return InternalMe(
        id=account.id,
        employee_code=account.employee_code,
        username=account.username,
        full_name=account.full_name,
        email=account.email,
        email_verified=bool(account.email_verified_at),
        phone=account.phone or "",
        role=cast(Literal["STAFF", "ADMIN"], account.role_code),
        status=cast(
            Literal["INVITED", "ACTIVE", "SUSPENDED", "REVOKED"], account.status
        ),
        version=account.version,
        avatar_url=(
            f"/api/v1/media/{account.avatar_asset_id}/raw"
            if account.avatar_asset_id
            else None
        ),
    )


def lock_active_customer(db: Session, customer_id: UUID) -> Customer:
    """Khóa dòng khách và kiểm tra lại trạng thái ngay trước khi ghi."""
    customer = auth_repo.lock_customer(db, customer_id)
    if customer is None or customer.status != "ACTIVE":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Tài khoản khách hàng đang bị khóa hoặc đã thu hồi.",
        )
    return customer


def update_me(db: Session, customer: Customer, payload: UpdateMeRequest) -> UserMe:
    fields = payload.model_fields_set
    customer = lock_active_customer(db, customer.id)
    original_email = customer.email

    if "full_name" in fields:
        if payload.full_name is None:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail="Họ và tên phải có ít nhất 2 ký tự.",
            )
        customer.full_name = normalize_full_name(payload.full_name)

    if "phone" in fields:
        customer.phone = normalize_phone(payload.phone or "") or None

    if "email" in fields:
        raw_email = (payload.email or "").strip()
        if not raw_email:
            customer.email = None
            customer.email_verified_at = None
        else:
            normalized_email = normalize_email(raw_email)
            current_email = (customer.email or "").strip().lower()
            if normalized_email != current_email:
                existing = user_repo.get_customer_by_email(db, normalized_email)
                if existing is not None and existing.id != customer.id:
                    raise HTTPException(
                        status_code=status.HTTP_409_CONFLICT,
                        detail="Email đã được sử dụng bởi tài khoản khách hàng khác.",
                    )
                customer.email = normalized_email
                customer.email_verified_at = None

    customer.version += 1
    customer.updated_at = datetime.now(UTC)

    try:
        if customer.email != original_email:
            db.flush()
            auth_repo.cancel_customer_password_challenges(db, customer.id)
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Email đã được sử dụng bởi tài khoản khách hàng khác.",
        ) from None

    db.refresh(customer)
    return get_me(db, customer)
