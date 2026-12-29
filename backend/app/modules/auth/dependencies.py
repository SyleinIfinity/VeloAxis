"""Strictly isolated FastAPI auth dependencies for Customer (A01/A03) vs Internal (G02/G04)."""

from __future__ import annotations

from datetime import UTC, datetime

from fastapi import Depends, HTTPException, Request, status
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.core.security import hash_token
from app.db.session import get_db
from app.modules.auth import challenges
from app.modules.auth import repository as auth_repo
from app.modules.users import repository as user_repo
from app.modules.users.models import Customer, InternalAccount


def _settings_from_request(request: Request) -> Settings:
    settings = getattr(request.app.state, "settings", None)
    return settings if isinstance(settings, Settings) else Settings()


# ---------------------------------------------------------------------------
# Customer dependencies (strictly A03 customer_sessions -> A01 customers)
# ---------------------------------------------------------------------------
def get_optional_customer(
    request: Request,
    db: Session = Depends(get_db),
) -> Customer | None:
    settings = _settings_from_request(request)
    if not request.cookies.get(settings.session_cookie_name):
        return None
    try:
        return get_current_customer(request, db)
    except HTTPException as error:
        if error.status_code in {401, 403}:
            return None
        raise


def get_current_customer(
    request: Request,
    db: Session = Depends(get_db),
) -> Customer:
    settings = _settings_from_request(request)
    raw_token = request.cookies.get(settings.session_cookie_name)
    if not raw_token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Vui lòng đăng nhập tài khoản khách hàng để tiếp tục.",
        )

    session = auth_repo.get_active_customer_session(db, hash_token(raw_token))
    if session is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Phiên khách hàng không hợp lệ hoặc đã hết hạn.",
        )

    customer = user_repo.get_customer_by_id(db, session.customer_id)
    if customer is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Phiên khách hàng không hợp lệ.",
        )

    if customer.status != "ACTIVE":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Tài khoản khách hàng đang bị khóa hoặc đã thu hồi.",
        )

    session.last_used_at = datetime.now(UTC)
    # Commit ngay để không giữ khóa dòng phiên trong lúc xử lý: mọi giao dịch khóa
    # theo thứ tự khách -> phiên, giống luồng Admin khóa tài khoản.
    db.commit()
    return customer


require_customer = get_current_customer


def get_locked_customer(
    request: Request,
    customer: Customer = Depends(get_current_customer),
    db: Session = Depends(get_db),
) -> Customer:
    """Cho route ghi: khóa dòng khách và kiểm tra lại phiên, giữ khóa tới khi commit."""
    token = request.cookies[_settings_from_request(request).session_cookie_name]
    return challenges.locked_customer_account(db, customer.id, hash_token(token))


# ---------------------------------------------------------------------------
# Internal dependencies (strictly G04 internal_sessions -> G02 internal_accounts)
# ---------------------------------------------------------------------------
def get_optional_internal(
    request: Request,
    db: Session = Depends(get_db),
) -> InternalAccount | None:
    settings = _settings_from_request(request)
    if not request.cookies.get(settings.internal_session_cookie_name):
        return None
    try:
        return get_current_internal(request, db)
    except HTTPException as error:
        if error.status_code in {401, 403}:
            return None
        raise


def get_current_internal(
    request: Request,
    db: Session = Depends(get_db),
) -> InternalAccount:
    settings = _settings_from_request(request)
    raw_token = request.cookies.get(settings.internal_session_cookie_name)
    if not raw_token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Vui lòng đăng nhập tài khoản nội bộ để tiếp tục.",
        )

    session = auth_repo.get_active_internal_session(db, hash_token(raw_token))
    if session is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Phiên nội bộ không hợp lệ hoặc đã hết hạn.",
        )

    account = user_repo.get_internal_by_id(db, session.internal_account_id)
    if account is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Phiên nội bộ không hợp lệ.",
        )

    if account.status != "ACTIVE":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Tài khoản nội bộ chưa kích hoạt hoặc đang bị khóa.",
        )

    # Không flush ở đây: luồng cần khóa phải khóa tài khoản trước, phiên sau.
    session.last_used_at = datetime.now(UTC)
    return account


def require_staff_or_admin(
    account: InternalAccount = Depends(get_current_internal),
) -> InternalAccount:
    if account.role_code not in {"STAFF", "ADMIN"}:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Bạn không có quyền vận hành nội bộ.",
        )
    return account


def require_admin(
    account: InternalAccount = Depends(get_current_internal),
) -> InternalAccount:
    if account.role_code != "ADMIN":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Bạn không có quyền quản trị.",
        )
    return account
