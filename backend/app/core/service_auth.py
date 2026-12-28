"""Service-to-service OIDC authentication for internal Cloud Run callbacks."""

from __future__ import annotations

from fastapi import HTTPException, Request, status
from google.auth.transport.requests import Request as GoogleAuthRequest
from google.oauth2 import id_token

from app.core.config import Settings


def _settings(request: Request) -> Settings:
    cfg = getattr(request.app.state, "settings", None)
    return cfg if isinstance(cfg, Settings) else Settings()


def verify_google_oidc_token(token: str, audience: str | None) -> dict:
    """Wrapper over google.oauth2.id_token.verify_oauth2_token for testability."""
    return dict(
        id_token.verify_oauth2_token(token, GoogleAuthRequest(), audience=audience)
    )


def require_payment_webhook_service(request: Request) -> str:
    """Require a verified service identity and a configured audience."""
    settings = _settings(request)
    expected_sa = settings.payment_webhook_service_account.strip().lower()
    if not expected_sa:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Chưa cấu hình danh tính dịch vụ webhook thanh toán.",
        )

    auth_header = request.headers.get("authorization", "")
    scheme, _, token = auth_header.partition(" ")
    if scheme.lower() != "bearer" or not token.strip():
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Thiếu mã xác thực dịch vụ.",
        )

    audience = (
        settings.payment_event_audience.strip()
        or settings.public_api_url.strip().rstrip("/")
        or None
    )
    if not audience:
        raise HTTPException(503, "Chưa cấu hình audience webhook.")
    try:
        claims = verify_google_oidc_token(token.strip(), audience=audience)
    except Exception:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Mã xác thực dịch vụ không hợp lệ.",
        ) from None

    email = str(claims.get("email") or "").strip().lower()
    if claims.get("email_verified") is not True or email != expected_sa:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Danh tính dịch vụ không được phép gọi endpoint này.",
        )
    return email
