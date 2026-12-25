import hmac
import re
from collections.abc import Callable
from datetime import UTC, datetime, timedelta
from typing import Literal
from urllib.parse import urlencode, urlsplit
from uuid import UUID

from fastapi import HTTPException, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.core.security import (
    LoginRateLimiter,
    generate_token,
    hash_password,
    hash_token,
    verify_password,
)
from app.integrations.oauth.client import (
    OAuthClientError,
    OAuthProfile,
    OAuthProvider,
    build_authorize_url,
    exchange_code_for_profile,
    pkce_code_challenge,
)
from app.modules.auth import challenges
from app.modules.auth import repository as auth_repo
from app.modules.auth.schemas import (
    AuthProvidersResponse,
    LoginRequest,
    RegisterRequest,
)
from app.modules.users import repository as user_repo
from app.modules.users import service as users_service
from app.modules.users.models import User
from app.modules.users.schemas import UserMe

OAuthIntent = Literal["login", "register", "link"]
OAuthExchangeFn = Callable[..., OAuthProfile]

_ALLOWED_RETURN_PREFIXES = (
    "/checkout",
    "/account",
    "/products",
)
_USERNAME_SLUG_RE = re.compile(r"[^a-z0-9]+")


def validate_return_to(value: str | None) -> str | None:
    if value is None or value == "":
        return None
    if any(ord(ch) < 32 for ch in value):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Đường dẫn chuyển hướng không hợp lệ.",
        )
    if not value.startswith("/") or value.startswith("//") or "\\" in value:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Chỉ chấp nhận đường dẫn nội bộ hợp lệ.",
        )
    parts = urlsplit(value)
    if parts.scheme or parts.netloc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Chỉ chấp nhận đường dẫn nội bộ hợp lệ.",
        )
    path = parts.path
    if path != "/" and not any(
        path == prefix or path.startswith(f"{prefix}/")
        for prefix in _ALLOWED_RETURN_PREFIXES
    ):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Đường dẫn chuyển hướng không được phép.",
        )
    return value


def _issue_session(db: Session, *, user_id: UUID, settings: Settings) -> str:
    raw_token = generate_token(32)
    expires = datetime.now(UTC) + timedelta(hours=settings.session_ttl_hours)
    auth_repo.create_session(
        db,
        token_hash=hash_token(raw_token),
        owner_id=user_id,
        expires=expires,
    )
    return raw_token


def register_user(
    db: Session,
    payload: RegisterRequest,
    settings: Settings,
) -> tuple[UserMe, str]:
    username = users_service.normalize_username(payload.username)
    email = users_service.normalize_email(payload.email)
    challenges.check_password(payload.password, payload.confirm_password)
    auth_repo.lock_email(db, challenges.REGISTER, email)

    if user_repo.get_user_by_username(db, username) is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Tên đăng nhập đã tồn tại.",
        )
    if user_repo.get_user_by_email(db, email) is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Email đã được sử dụng.",
        )

    challenges.consume_otp(db, challenges.REGISTER, email, payload.otp_code)
    password_hash = hash_password(payload.password)
    try:
        user = user_repo.create_user(
            db,
            username=username,
            password_hash=password_hash,
            full_name=None,
            email=email,
            phone="",
            admin=False,
            verified=True,
        )
        raw_token = _issue_session(db, user_id=user.id, settings=settings)
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Tên đăng nhập hoặc email đã tồn tại.",
        ) from None

    db.refresh(user)
    return users_service.get_me(db, user), raw_token


def login_user(
    db: Session,
    payload: LoginRequest,
    *,
    settings: Settings,
    rate_limiter: LoginRateLimiter,
    client_ip: str,
) -> tuple[UserMe, str]:
    username = payload.username.strip().lower()
    limit_key = f"{client_ip}:{username}"
    if rate_limiter.is_limited(limit_key):
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Bạn đã thử đăng nhập sai quá nhiều lần. Vui lòng thử lại sau.",
        )

    user = user_repo.get_user_by_username(db, username)
    if user is None or not verify_password(payload.password, user.password):
        rate_limiter.record_failure(limit_key)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Tên đăng nhập hoặc mật khẩu không đúng.",
        )

    if user_repo.is_user_suspended(db, user.id):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Tài khoản đang bị khóa.",
        )

    # A concurrent reset must not leave a new session authenticated by an old password.
    password_hash = user.password
    user = auth_repo.lock_user(db, user.id)
    if not user or user.password != password_hash:
        raise HTTPException(401, "Thông tin đăng nhập đã thay đổi. Vui lòng thử lại.")
    rate_limiter.clear(limit_key)
    raw_token = _issue_session(db, user_id=user.id, settings=settings)
    db.commit()
    return users_service.get_me(db, user), raw_token


def logout_user(db: Session, raw_token: str | None) -> None:
    if not raw_token:
        return
    auth_repo.delete_session(db, hash_token(raw_token))
    db.commit()


def get_providers(settings: Settings) -> AuthProvidersResponse:
    google_id, google_secret = settings.resolved_google_oauth()
    facebook_id, facebook_secret = settings.resolved_facebook_oauth()
    return AuthProvidersResponse(
        google=bool(google_id and google_secret),
        facebook=bool(facebook_id and facebook_secret),
    )


def _provider_credentials(
    provider: OAuthProvider, settings: Settings
) -> tuple[str, str]:
    if provider == "google":
        creds = settings.resolved_google_oauth()
    else:
        creds = settings.resolved_facebook_oauth()
    if not creds[0] or not creds[1]:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=f"Đăng nhập bằng {provider.title()} chưa được cấu hình.",
        )
    return creds


def start_oauth(
    db: Session,
    *,
    provider: OAuthProvider,
    intent: OAuthIntent,
    return_to: str | None,
    web_origin: str,
    redirect_uri: str,
    settings: Settings,
    link_user: User | None = None,
    session_hash: str | None = None,
) -> tuple[str, str]:
    if intent == "link" and (not link_user or not session_hash):
        raise HTTPException(401, "Vui lòng đăng nhập trước khi liên kết.")
    client_id, _ = _provider_credentials(provider, settings)
    safe_return_to = validate_return_to(return_to)

    state = generate_token(32)
    browser_nonce = generate_token(24)
    code_verifier = generate_token(48)
    code_challenge = pkce_code_challenge(code_verifier)
    expires = datetime.now(UTC) + timedelta(seconds=settings.oauth_state_ttl_seconds)

    auth_repo.create_challenge(
        db,
        kind="OAUTH_STATE",
        user_id=link_user.id if link_user else None,
        token_hash=hash_token(state),
        expires=expires,
        context={
            "provider": provider,
            "intent": intent,
            "session_hash": session_hash if link_user else None,
            "return_to": safe_return_to,
            "web_origin": web_origin,
            "nonce_hash": hash_token(browser_nonce),
            "code_verifier": code_verifier,
        },
    )
    db.commit()

    authorize_url = build_authorize_url(
        provider,
        client_id=client_id,
        redirect_uri=redirect_uri,
        state=state,
        code_challenge=code_challenge,
    )
    return authorize_url, browser_nonce


def _build_redirect(
    web_origin: str, path: str, params: dict[str, str] | None = None
) -> str:
    base = web_origin.rstrip("/") if web_origin else ""
    if params:
        sep = "&" if "?" in path else "?"
        return f"{base}{path}{sep}{urlencode(params)}"
    return f"{base}{path}"


def _social_username(provider: OAuthProvider, profile: OAuthProfile) -> str:
    seed = (
        profile.email.split("@")[0]
        if profile.email
        else profile.full_name or profile.subject
    )
    slug = _USERNAME_SLUG_RE.sub("", seed.lower())[:20] or provider
    suffix = generate_token(6).lower().replace("-", "").replace("_", "")[:8]
    return f"{provider}_{slug}_{suffix}"


def complete_oauth(
    db: Session,
    *,
    provider: OAuthProvider,
    code: str | None,
    state: str | None,
    error: str | None,
    browser_nonce: str | None,
    redirect_uri: str,
    settings: Settings,
    session_hash: str | None = None,
    oauth_exchange: OAuthExchangeFn = exchange_code_for_profile,
) -> tuple[str, str | None]:
    if not state or not browser_nonce:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Trạng thái OAuth không hợp lệ hoặc đã hết hạn.",
        )

    challenge = auth_repo.consume_challenge(
        db, kind="OAUTH_STATE", token_hash=hash_token(state)
    )
    if challenge is None or not isinstance(challenge.context, dict):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Trạng thái OAuth không hợp lệ hoặc đã được sử dụng.",
        )

    context = challenge.context
    owner = challenge.user_id
    db.commit()
    expected_nonce_hash = str(context.get("nonce_hash") or "")
    actual_nonce_hash = hash_token(browser_nonce)
    if context.get("provider") != provider or not hmac.compare_digest(
        expected_nonce_hash, actual_nonce_hash
    ):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Phiên OAuth không khớp trình duyệt hoặc nhà cung cấp.",
        )

    intent = context.get("intent")
    if intent == "link":
        if (
            not owner
            or not session_hash
            or not hmac.compare_digest(
                str(context.get("session_hash") or ""), session_hash
            )
        ):
            raise HTTPException(
                401, "Vui lòng liên kết lại trong phiên đăng nhập ban đầu."
            )
        challenges.locked_account(db, owner, session_hash)
        db.commit()
    return_to = validate_return_to(context.get("return_to"))
    web_origin = str(context.get("web_origin") or "")
    code_verifier = context.get("code_verifier")
    auth_page = {"register": "/register", "link": "/account"}.get(intent, "/login")

    if error or not code:
        params: dict[str, str] = {
            "oauth_error": "cancelled" if error == "access_denied" else "failed",
            "provider": provider,
        }
        if return_to:
            params["return_to"] = return_to
        return _build_redirect(web_origin, auth_page, params), None

    client_id, client_secret = _provider_credentials(provider, settings)
    try:
        profile = oauth_exchange(
            provider,
            client_id=client_id,
            client_secret=client_secret,
            redirect_uri=redirect_uri,
            code=code,
            code_verifier=str(code_verifier) if code_verifier else None,
        )
    except OAuthClientError:
        params = {"oauth_error": "provider_error", "provider": provider}
        if return_to:
            params["return_to"] = return_to
        return _build_redirect(web_origin, auth_page, params), None

    if profile.provider != provider or not profile.subject.strip():
        raise HTTPException(400, "Không xác định được danh tính đăng nhập.")

    if intent == "link" and owner and session_hash:
        # Re-check session after the provider round trip, under the same lock as unlink.
        user = challenges.locked_account(db, owner, session_hash)
        identity = auth_repo.get_social_identity(
            db, provider=provider, subject=profile.subject
        )
        if identity and identity.user_id != user.id:
            raise HTTPException(409, "Danh tính này đã liên kết với tài khoản khác.")
        if identity is None:
            if provider in auth_repo.providers_for(db, user.id):
                raise HTTPException(
                    409, "Hãy hủy liên kết hiện tại trước khi liên kết tài khoản khác."
                )
            try:
                auth_repo.create_social_identity(
                    db, user_id=user.id, provider=provider, subject=profile.subject
                )
                db.commit()
            except IntegrityError:
                db.rollback()
                raise HTTPException(409, "Danh tính này đã được liên kết.") from None
        return _build_redirect(web_origin, "/account", {"linked": provider}), None

    if intent == "register":
        return _complete_oauth_register(
            db,
            provider=provider,
            profile=profile,
            return_to=return_to,
            web_origin=web_origin,
            settings=settings,
        )
    return _complete_oauth_login(
        db,
        provider=provider,
        profile=profile,
        return_to=return_to,
        web_origin=web_origin,
        settings=settings,
    )


def _complete_oauth_register(
    db: Session,
    *,
    provider: OAuthProvider,
    profile: OAuthProfile,
    return_to: str | None,
    web_origin: str,
    settings: Settings,
) -> tuple[str, str | None]:
    if (
        auth_repo.get_social_identity(db, provider=provider, subject=profile.subject)
        is not None
    ):
        params: dict[str, str] = {
            "oauth_error": "identity_exists",
            "provider": provider,
        }
        if return_to:
            params["return_to"] = return_to
        return _build_redirect(web_origin, "/register", params), None

    normalized_email: str | None = None
    if profile.email:
        normalized_email = users_service.normalize_email(profile.email)
        if user_repo.get_user_by_email(db, normalized_email) is not None:
            params = {"oauth_error": "email_exists", "provider": provider}
            if return_to:
                params["return_to"] = return_to
            return _build_redirect(web_origin, "/register", params), None

    full_name = " ".join(profile.full_name.strip().split())
    if len(full_name) < 2:
        full_name = f"Người dùng {provider.title()}"

    try:
        user = user_repo.create_user(
            db,
            username=_social_username(provider, profile),
            password_hash=None,
            full_name=full_name[:120],
            email=normalized_email,
            phone="",
            admin=False,
            verified=bool(normalized_email and profile.email_verified),
        )
        auth_repo.create_social_identity(
            db,
            user_id=user.id,
            provider=provider,
            subject=profile.subject,
        )
        raw_token = _issue_session(db, user_id=user.id, settings=settings)
        db.commit()
    except IntegrityError:
        db.rollback()
        params = {"oauth_error": "identity_exists", "provider": provider}
        if return_to:
            params["return_to"] = return_to
        return _build_redirect(web_origin, "/register", params), None

    destination = return_to or "/account"
    extra = (
        {"registered_provider": provider}
        if destination.startswith("/account")
        else None
    )
    return _build_redirect(web_origin, destination, extra), raw_token


def _complete_oauth_login(
    db: Session,
    *,
    provider: OAuthProvider,
    profile: OAuthProfile,
    return_to: str | None,
    web_origin: str,
    settings: Settings,
) -> tuple[str, str | None]:
    identity = auth_repo.get_social_identity(
        db, provider=provider, subject=profile.subject
    )
    if identity is None:
        collision = profile.email and user_repo.get_user_by_email(db, profile.email)
        params: dict[str, str] = {
            "oauth_error": "email_exists" if collision else "not_registered",
            "provider": provider,
        }
        if return_to:
            params["return_to"] = return_to
        return _build_redirect(web_origin, "/login", params), None

    user = auth_repo.lock_user(db, identity.user_id)
    if (
        user is None
        or auth_repo.get_social_identity(db, provider=provider, subject=profile.subject)
        is not identity
    ):
        params = {"oauth_error": "not_registered", "provider": provider}
        if return_to:
            params["return_to"] = return_to
        return _build_redirect(web_origin, "/login", params), None

    if user_repo.is_user_suspended(db, user.id):
        return (
            _build_redirect(
                web_origin,
                "/login",
                {"oauth_error": "account_suspended", "provider": provider},
            ),
            None,
        )

    raw_token = _issue_session(db, user_id=user.id, settings=settings)
    db.commit()
    return _build_redirect(web_origin, return_to or "/account"), raw_token


def unlink(db: Session, user: User, provider: OAuthProvider) -> UserMe:
    linked = auth_repo.providers_for(db, user.id)
    if provider not in linked:
        raise HTTPException(404, "Phương thức này chưa được liên kết.")
    if user.password is None and len(linked) <= 1:
        raise HTTPException(
            400, "Hãy thiết lập mật khẩu trước khi hủy liên kết cuối cùng."
        )
    auth_repo.unlink_provider(db, user.id, provider)
    db.commit()
    return users_service.get_me(db, user)
