from urllib.parse import urlsplit

from fastapi import (
    APIRouter,
    BackgroundTasks,
    Depends,
    Query,
    Request,
    Response,
    status,
)
from fastapi.responses import RedirectResponse
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.core.security import LoginRateLimiter, hash_token
from app.db.session import get_db
from app.integrations.oauth.client import OAuthProvider, exchange_code_for_profile
from app.modules.auth import challenges
from app.modules.auth import service as auth_service
from app.modules.auth.dependencies import get_current_user
from app.modules.auth.schemas import (
    AuthMessage,
    AuthProvidersResponse,
    EmailRequest,
    ForgotPasswordRequest,
    LoginRequest,
    RegisterRequest,
    ResetPasswordRequest,
)
from app.modules.auth.service import OAuthExchangeFn, OAuthIntent
from app.modules.users.schemas import UserMe

router = APIRouter(prefix="/api/v1/auth", tags=["auth"])


def _settings(request: Request) -> Settings:
    settings = getattr(request.app.state, "settings", None)
    return settings if isinstance(settings, Settings) else Settings()


def _rate_limiter(request: Request) -> LoginRateLimiter:
    limiter = getattr(request.app.state, "login_rate_limiter", None)
    if isinstance(limiter, LoginRateLimiter):
        return limiter
    limiter = LoginRateLimiter()
    request.app.state.login_rate_limiter = limiter
    return limiter


def _oauth_exchange(request: Request) -> OAuthExchangeFn:
    override = getattr(request.app.state, "oauth_exchange", None)
    return override if callable(override) else exchange_code_for_profile


def _request_scheme(request: Request) -> str:
    forwarded = request.headers.get("x-forwarded-proto", "").split(",")[0].strip()
    return forwarded or request.url.scheme


def _request_host(request: Request) -> str:
    forwarded = request.headers.get("x-forwarded-host", "").split(",")[0].strip()
    return forwarded or request.headers.get("host") or request.url.netloc


def _cookie_secure(request: Request, settings: Settings) -> bool:
    if settings.cookie_secure is not None:
        return settings.cookie_secure
    return _request_scheme(request) == "https"


def _set_session_cookie(
    response: Response,
    *,
    raw_token: str,
    request: Request,
    settings: Settings,
) -> None:
    response.set_cookie(
        key=settings.session_cookie_name,
        value=raw_token,
        httponly=True,
        secure=_cookie_secure(request, settings),
        samesite="lax",
        max_age=settings.session_ttl_hours * 3600,
        path="/",
    )


def _resolve_web_origin(request: Request, settings: Settings) -> str:
    allowed = set(settings.allowed_web_origins())
    scheme = _request_scheme(request)
    host = _request_host(request)
    current_origin = f"{scheme}://{host}".rstrip("/")

    for header in ("origin", "referer"):
        raw = request.headers.get(header)
        if not raw:
            continue
        parsed = urlsplit(raw)
        if parsed.scheme and parsed.netloc:
            candidate = f"{parsed.scheme}://{parsed.netloc}".rstrip("/")
            if candidate in allowed:
                return "" if candidate == current_origin else candidate

    if current_origin in allowed:
        return ""

    if settings.public_web_url:
        return settings.public_web_url.strip().rstrip("/")
    return ""


def _resolve_callback_url(
    request: Request, provider: OAuthProvider, settings: Settings
) -> str:
    scheme = _request_scheme(request)
    host = _request_host(request)
    if host:
        return f"{scheme}://{host}/api/v1/auth/{provider}/callback"
    base = settings.public_api_url.strip().rstrip("/")
    return f"{base}/api/v1/auth/{provider}/callback"


@router.post("/register/send-otp", operation_id="sendRegistrationOtp")
def send_registration_otp(
    payload: EmailRequest, request: Request, db: Session = Depends(get_db)
) -> AuthMessage:
    challenges.send_otp(db, _settings(request), challenges.REGISTER, payload.email)
    return AuthMessage(message="Đã gửi mã OTP. Mã có hiệu lực trong 5 phút.")


@router.post("/password/forgot", operation_id="forgotPassword")
def forgot_password(
    payload: ForgotPasswordRequest,
    request: Request,
    tasks: BackgroundTasks,
    db: Session = Depends(get_db),
) -> AuthMessage:
    challenges.forgot_password(db, _settings(request), payload.email, tasks)
    return AuthMessage(
        message="Nếu email khớp với một tài khoản, bạn sẽ nhận được liên kết đặt lại mật khẩu có hiệu lực trong 15 phút."
    )


@router.post("/password/reset", operation_id="resetPassword")
def reset_password(
    payload: ResetPasswordRequest, db: Session = Depends(get_db)
) -> AuthMessage:
    challenges.reset_password(db, payload)
    return AuthMessage(message="Đã đặt lại mật khẩu. Vui lòng đăng nhập lại.")


@router.post(
    "/register",
    response_model=UserMe,
    status_code=status.HTTP_201_CREATED,
    operation_id="register",
)
def register(
    payload: RegisterRequest,
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
) -> UserMe:
    settings = _settings(request)
    user_me, raw_token = auth_service.register_user(db, payload, settings)
    _set_session_cookie(
        response, raw_token=raw_token, request=request, settings=settings
    )
    return user_me


@router.post("/login", response_model=UserMe, operation_id="login")
def login(
    payload: LoginRequest,
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
) -> UserMe:
    settings = _settings(request)
    client_ip = request.client.host if request.client else "unknown"
    user_me, raw_token = auth_service.login_user(
        db,
        payload,
        settings=settings,
        rate_limiter=_rate_limiter(request),
        client_ip=client_ip,
    )
    _set_session_cookie(
        response, raw_token=raw_token, request=request, settings=settings
    )
    return user_me


@router.get(
    "/providers",
    response_model=AuthProvidersResponse,
    operation_id="getAuthProviders",
)
def get_providers(request: Request) -> AuthProvidersResponse:
    return auth_service.get_providers(_settings(request))


@router.get(
    "/{provider}",
    status_code=status.HTTP_302_FOUND,
    operation_id="startOAuth",
)
def start_oauth(
    provider: OAuthProvider,
    request: Request,
    intent: OAuthIntent = Query(default="login"),
    return_to: str | None = Query(default=None),
    db: Session = Depends(get_db),
) -> RedirectResponse:
    settings = _settings(request)
    web_origin = _resolve_web_origin(request, settings)
    redirect_uri = _resolve_callback_url(request, provider, settings)
    link_user = get_current_user(request, db) if intent == "link" else None
    authorize_url, browser_nonce = auth_service.start_oauth(
        db,
        provider=provider,
        intent=intent,
        link_user=link_user,
        session_hash=hash_token(request.cookies[settings.session_cookie_name])
        if link_user
        else None,
        return_to=return_to,
        web_origin=web_origin,
        redirect_uri=redirect_uri,
        settings=settings,
    )
    redirect = RedirectResponse(url=authorize_url, status_code=status.HTTP_302_FOUND)
    redirect.set_cookie(
        key=settings.oauth_state_cookie_name,
        value=browser_nonce,
        httponly=True,
        secure=_cookie_secure(request, settings),
        samesite="lax",
        max_age=settings.oauth_state_ttl_seconds,
        path="/api/v1/auth",
    )
    return redirect


@router.get(
    "/{provider}/callback",
    status_code=status.HTTP_302_FOUND,
    operation_id="oauthCallback",
)
def oauth_callback(
    provider: OAuthProvider,
    request: Request,
    code: str | None = Query(default=None),
    state: str | None = Query(default=None),
    error: str | None = Query(default=None),
    db: Session = Depends(get_db),
) -> RedirectResponse:
    settings = _settings(request)
    browser_nonce = request.cookies.get(settings.oauth_state_cookie_name)
    redirect_uri = _resolve_callback_url(request, provider, settings)
    redirect_url, session_token = auth_service.complete_oauth(
        db,
        provider=provider,
        code=code,
        state=state,
        error=error,
        browser_nonce=browser_nonce,
        redirect_uri=redirect_uri,
        settings=settings,
        oauth_exchange=_oauth_exchange(request),
        session_hash=hash_token(request.cookies.get(settings.session_cookie_name, "")),
    )
    redirect = RedirectResponse(url=redirect_url, status_code=status.HTTP_302_FOUND)
    redirect.delete_cookie(key=settings.oauth_state_cookie_name, path="/api/v1/auth")
    if session_token:
        _set_session_cookie(
            redirect, raw_token=session_token, request=request, settings=settings
        )
    return redirect


@router.post(
    "/logout",
    status_code=status.HTTP_204_NO_CONTENT,
    operation_id="logout",
)
def logout(
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
) -> Response:
    settings = _settings(request)
    raw_token = request.cookies.get(settings.session_cookie_name)
    auth_service.logout_user(db, raw_token)
    response.delete_cookie(key=settings.session_cookie_name, path="/")
    response.status_code = status.HTTP_204_NO_CONTENT
    return response
