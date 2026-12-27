from fastapi import Depends, HTTPException, Request, status
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.core.security import hash_token
from app.db.session import get_db
from app.modules.auth import repository as auth_repo
from app.modules.users import repository as user_repo
from app.modules.users.models import User


def _settings_from_request(request: Request) -> Settings:
    settings = getattr(request.app.state, "settings", None)
    return settings if isinstance(settings, Settings) else Settings()


def get_current_user(
    request: Request,
    db: Session = Depends(get_db),
) -> User:
    settings = _settings_from_request(request)
    raw_token = request.cookies.get(settings.session_cookie_name)
    if not raw_token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Vui lòng đăng nhập để tiếp tục.",
        )

    session = auth_repo.get_active_session(db, hash_token(raw_token))
    if session is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Phiên đăng nhập không hợp lệ hoặc đã hết hạn.",
        )

    user = user_repo.get_user_by_id(db, session.owner)
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Phiên đăng nhập không hợp lệ.",
        )

    if user_repo.is_user_suspended(db, user.id):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Tài khoản đang bị khóa.",
        )

    return user


def require_admin(current_user: User = Depends(get_current_user)) -> User:
    if not current_user.admin:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Bạn không có quyền quản trị.",
        )
    return current_user


def get_optional_user(request: Request, db: Session = Depends(get_db)) -> User | None:
    settings = _settings_from_request(request)
    if not request.cookies.get(settings.session_cookie_name):
        return None
    try:
        return get_current_user(request, db)
    except HTTPException as error:
        if error.status_code in {401, 403}:
            return None
        raise
