"""Strictly separated auth services for Customer (A01–A04) vs Internal (G02/G04) (ERD v7)."""

from __future__ import annotations

import hmac
import re
from collections.abc import Callable
from datetime import UTC, datetime, timedelta
from typing import Literal
from urllib.parse import urlencode, urlsplit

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
from app.modules.users.models import Customer, InternalAccount
from app.modules.users.schemas import InternalMe, UserMe

OAuthIntent = Literal["login", "register", "link"]
OAuthExchangeFn = Callable[..., OAuthProfile]

_ALLOWED_RETURN_PREFIXES = (
    "/checkout",
    "/account",
    "/products",
    "/promotions",
    "/admin",
    "/staff",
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


def _issue_customer_session(
    db: Session, *, customer: Customer, settings: Settings
) -> str:
    raw_token = generate_token(32)
    now = datetime.now(UTC)
    expires = now + timedelta(hours=settings.session_ttl_hours)
    auth_repo.create_customer_session(
        db,
        token_hash=hash_token(raw_token),
        customer_id=customer.id,
        expires=expires,
    )
    customer.last_login_at = now
    customer.updated_at = now
    return raw_token


def _issue_internal_session(
    db: Session, *, account: InternalAccount, settings: Settings
) -> str:
    raw_token = generate_token(32)
    now = datetime.now(UTC)
    expires = now + timedelta(hours=settings.session_ttl_hours)
    auth_repo.create_internal_session(
        db,
        token_hash=hash_token(raw_token),
        internal_account_id=account.id,
        expires=expires,
    )
    account.last_login_at = now
    account.updated_at = now
    return raw_token


# ---------------------------------------------------------------------------
# Customer Auth (A01–A04 only)
# ---------------------------------------------------------------------------
def register_customer(
    db: Session,
    payload: RegisterRequest,
    settings: Settings,
) -> tuple[UserMe, str]:
    username = users_service.normalize_username(payload.username)
    email = users_service.normalize_email(payload.email)
    challenges.check_password(payload.password, payload.confirm_password)
    auth_repo.lock_email(db, "customer", challenges.REGISTER, email)

    if user_repo.get_customer_by_username(db, username) is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Tên đăng nhập đã tồn tại.",
        )
    if user_repo.get_customer_by_email(db, email) is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Email đã được sử dụng.",
        )

    challenges.consume_customer_otp(db, challenges.REGISTER, email, payload.otp_code)
    password_hash = hash_password(payload.password)
    try:
        customer = user_repo.create_customer(
            db,
            username=username,
            password_hash=password_hash,
            full_name=None,
            email=email,
            phone=None,
            status="ACTIVE",
            verified=True,
        )
        raw_token = _issue_customer_session(db, customer=customer, settings=settings)
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Tên đăng nhập hoặc email đã tồn tại.",
        ) from None

    db.refresh(customer)
    return users_service.get_me(db, customer), raw_token


def login_customer(
    db: Session,
    payload: LoginRequest,
    *,
    settings: Settings,
    rate_limiter: LoginRateLimiter,
    client_ip: str,
) -> tuple[UserMe, str]:
    """Strictly queries A01 customers — never falls back to G02 internal_accounts."""
    identifier = payload.username.strip().lower()
    limit_key = f"customer:{client_ip}:{identifier}"
    if rate_limiter.is_limited(limit_key):
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Bạn đã thử đăng nhập sai quá nhiều lần. Vui lòng thử lại sau.",
        )

    customer = user_repo.get_customer_by_username(db, identifier)
    if customer is None and "@" in identifier:
        customer = user_repo.get_customer_by_email(db, identifier)

    if customer is None or not verify_password(
        payload.password, customer.password_hash
    ):
        rate_limiter.record_failure(limit_key)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Tên đăng nhập hoặc mật khẩu khách hàng không đúng.",
        )

    if customer.status != "ACTIVE":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Tài khoản khách hàng đang bị khóa hoặc đã thu hồi.",
        )

    password_hash = customer.password_hash
    customer = auth_repo.lock_customer(db, customer.id)
    if not customer or customer.password_hash != password_hash:
        raise HTTPException(401, "Thông tin đăng nhập đã thay đổi. Vui lòng thử lại.")
    rate_limiter.clear(limit_key)
    raw_token = _issue_customer_session(db, customer=customer, settings=settings)
    db.commit()
    return users_service.get_me(db, customer), raw_token


def logout_customer(db: Session, raw_token: str | None) -> None:
    if not raw_token:
        return
    auth_repo.revoke_customer_session(db, hash_token(raw_token))
    db.commit()


# ---------------------------------------------------------------------------
# Internal Auth (G02 / G04 only — no social login, no public registration!)
# ---------------------------------------------------------------------------
def login_internal(
    db: Session,
    payload: LoginRequest,
    *,
    settings: Settings,
    rate_limiter: LoginRateLimiter,
    client_ip: str,
) -> tuple[InternalMe, str]:
    """Strictly queries G02 internal_accounts — never falls back to A01 customers."""
    identifier = payload.username.strip().lower()
    limit_key = f"internal:{client_ip}:{identifier}"
    if rate_limiter.is_limited(limit_key):
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Bạn đã thử đăng nhập sai quá nhiều lần. Vui lòng thử lại sau.",
        )

    account = user_repo.get_internal_by_username(db, identifier)
    if account is None and "@" in identifier:
        account = user_repo.get_internal_by_email(db, identifier)

    if account is None or not verify_password(payload.password, account.password_hash):
        rate_limiter.record_failure(limit_key)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Tên đăng nhập hoặc mật khẩu nội bộ không đúng.",
        )

    if account.status != "ACTIVE":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Tài khoản nội bộ chưa kích hoạt hoặc đang bị khóa.",
        )

    password_hash = account.password_hash
    account = auth_repo.lock_internal_account(db, account.id)
    if not account or account.password_hash != password_hash:
        raise HTTPException(401, "Thông tin đăng nhập đã thay đổi. Vui lòng thử lại.")
    rate_limiter.clear(limit_key)
    raw_token = _issue_internal_session(db, account=account, settings=settings)
    db.commit()
    return users_service.build_internal_me(account), raw_token


def logout_internal(db: Session, raw_token: str | None) -> None:
    if not raw_token:
        return
    auth_repo.revoke_internal_session(db, hash_token(raw_token))
    db.commit()


# ---------------------------------------------------------------------------
# Social OAuth (strictly Customer A01/A02/A03 — NEVER activates/opens G02/G03/G04)
# ---------------------------------------------------------------------------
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
    link_customer: Customer | None = None,
    session_hash: str | None = None,
) -> tuple[str, str]:
    if intent == "link" and (not link_customer or not session_hash):
        raise HTTPException(401, "Vui lòng đăng nhập khách hàng trước khi liên kết.")
    client_id, _ = _provider_credentials(provider, settings)
    safe_return_to = validate_return_to(return_to)

    state = generate_token(32)
    browser_nonce = generate_token(24)
    code_verifier = generate_token(48)
    code_challenge = pkce_code_challenge(code_verifier)
    expires = datetime.now(UTC) + timedelta(seconds=settings.oauth_state_ttl_seconds)

    auth_repo.create_customer_challenge(
        db,
        kind="OAUTH_STATE",
        customer_id=link_customer.id if link_customer else None,
        token_hash=hash_token(state),
        expires=expires,
        context={
            "provider": provider,
            "intent": intent,
            "session_hash": session_hash if link_customer else None,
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

    challenge = auth_repo.consume_customer_challenge(
        db, kind="OAUTH_STATE", token_hash=hash_token(state)
    )
    if challenge is None or not isinstance(challenge.context, dict):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Trạng thái OAuth không hợp lệ hoặc đã được sử dụng.",
        )

    context = challenge.context
    owner = challenge.customer_id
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
        challenges.locked_customer_account(db, owner, session_hash)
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
        customer = challenges.locked_customer_account(db, owner, session_hash)
        identity = auth_repo.get_social_identity(
            db, provider=provider, subject=profile.subject
        )
        if identity and identity.customer_id != customer.id:
            raise HTTPException(409, "Danh tính này đã liên kết với tài khoản khác.")
        if identity is None:
            if provider in auth_repo.providers_for(db, customer.id):
                raise HTTPException(
                    409, "Hãy hủy liên kết hiện tại trước khi liên kết tài khoản khác."
                )
            try:
                auth_repo.create_social_identity(
                    db,
                    customer_id=customer.id,
                    provider=provider,
                    subject=profile.subject,
                    provider_email=profile.email,
                    provider_email_verified=profile.email_verified,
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
        if user_repo.get_customer_by_email(db, normalized_email) is not None:
            params = {"oauth_error": "email_exists", "provider": provider}
            if return_to:
                params["return_to"] = return_to
            return _build_redirect(web_origin, "/register", params), None

    full_name = " ".join(profile.full_name.strip().split())
    if len(full_name) < 2:
        full_name = f"Khách hàng {provider.title()}"

    try:
        customer = user_repo.create_customer(
            db,
            username=_social_username(provider, profile),
            password_hash=None,
            full_name=full_name[:150],
            email=normalized_email,
            phone=None,
            status="ACTIVE",
            verified=bool(normalized_email and profile.email_verified),
        )
        auth_repo.create_social_identity(
            db,
            customer_id=customer.id,
            provider=provider,
            subject=profile.subject,
            provider_email=normalized_email,
            provider_email_verified=profile.email_verified,
        )
        raw_token = _issue_customer_session(db, customer=customer, settings=settings)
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
        collision = profile.email and user_repo.get_customer_by_email(db, profile.email)
        params: dict[str, str] = {
            "oauth_error": "email_exists" if collision else "not_registered",
            "provider": provider,
        }
        if return_to:
            params["return_to"] = return_to
        return _build_redirect(web_origin, "/login", params), None

    customer = auth_repo.lock_customer(db, identity.customer_id)
    if (
        customer is None
        or auth_repo.get_social_identity(db, provider=provider, subject=profile.subject)
        is not identity
    ):
        params = {"oauth_error": "not_registered", "provider": provider}
        if return_to:
            params["return_to"] = return_to
        return _build_redirect(web_origin, "/login", params), None

    if customer.status != "ACTIVE":
        return (
            _build_redirect(
                web_origin,
                "/login",
                {"oauth_error": "account_suspended", "provider": provider},
            ),
            None,
        )

    identity.last_used_at = datetime.now(UTC)
    raw_token = _issue_customer_session(db, customer=customer, settings=settings)
    db.commit()
    return _build_redirect(web_origin, return_to or "/account"), raw_token


def unlink(db: Session, customer: Customer, provider: OAuthProvider) -> UserMe:
    linked = auth_repo.providers_for(db, customer.id)
    if provider not in linked:
        raise HTTPException(404, "Phương thức này chưa được liên kết.")
    if customer.password_hash is None and len(linked) <= 1:
        raise HTTPException(
            400, "Hãy thiết lập mật khẩu trước khi hủy liên kết cuối cùng."
        )
    auth_repo.unlink_provider(db, customer.id, provider)
    db.commit()
    return users_service.get_me(db, customer)
