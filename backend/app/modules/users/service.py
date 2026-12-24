import re
from typing import Literal

from fastapi import HTTPException, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.modules.auth import repository as auth_repo
from app.modules.users import repository as user_repo
from app.modules.users.account_service import get_default_address
from app.modules.users.models import User
from app.modules.users.schemas import DefaultAddress, UpdateMeRequest, UserMe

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
    if len(cleaned) < 2 or len(cleaned) > 120:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Họ và tên phải có ít nhất 2 ký tự.",
        )
    return cleaned


def normalize_email(value: str) -> str:
    cleaned = value.strip().lower()
    if len(cleaned) > 255 or not _EMAIL_RE.match(cleaned):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Địa chỉ email không hợp lệ.",
        )
    return cleaned


def normalize_phone(value: str) -> str:
    cleaned = value.strip()
    if len(cleaned) > 30:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Số điện thoại không hợp lệ.",
        )
    return cleaned


def resolve_user_status(db: Session, user: User) -> Literal["ACTIVE", "SUSPENDED"]:
    return "SUSPENDED" if user_repo.is_user_suspended(db, user.id) else "ACTIVE"


def build_user_me(
    db: Session,
    user: User,
    *,
    account_status: Literal["ACTIVE", "SUSPENDED"] = "ACTIVE",
    avatar_url: str | None = None,
    default_address: DefaultAddress | None = None,
) -> UserMe:
    return UserMe(
        id=user.id,
        username=user.username,
        full_name=user.name,
        has_password=user.password is not None,
        linked_providers=auth_repo.providers_for(db, user.id),
        email=user.email,
        email_verified=bool(user.verified and user.email),
        phone=user.phone or "",
        role="ADMIN" if user.admin else "CUSTOMER",
        status=account_status,
        avatar_url=avatar_url,
        default_address=default_address,
    )


def get_me(db: Session, user: User) -> UserMe:
    account_status = resolve_user_status(db, user)
    return build_user_me(
        db,
        user,
        account_status=account_status,
        avatar_url=None,
        default_address=get_default_address(db, user.id),
    )


def update_me(db: Session, user: User, payload: UpdateMeRequest) -> UserMe:
    fields = payload.model_fields_set
    original_email = user.email

    if "full_name" in fields:
        if payload.full_name is None:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail="Họ và tên phải có ít nhất 2 ký tự.",
            )
        user.name = normalize_full_name(payload.full_name)

    if "phone" in fields:
        user.phone = normalize_phone(payload.phone or "")

    if "email" in fields:
        raw_email = (payload.email or "").strip()
        if not raw_email:
            user.email = None
            user.verified = False
        else:
            normalized_email = normalize_email(raw_email)
            current_email = (user.email or "").strip().lower()
            if normalized_email != current_email:
                existing = user_repo.get_user_by_email(db, normalized_email)
                if existing is not None and existing.id != user.id:
                    raise HTTPException(
                        status_code=status.HTTP_409_CONFLICT,
                        detail="Email đã được sử dụng bởi tài khoản khác.",
                    )
                user.email = normalized_email
                user.verified = False

    try:
        if user.email != original_email:
            db.flush()
            auth_repo.cancel_password_challenges(db, user.id)
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Email đã được sử dụng bởi tài khoản khác.",
        ) from None

    db.refresh(user)
    return get_me(db, user)
