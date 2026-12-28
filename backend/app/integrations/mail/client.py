"""SendMail v1. Only the private mail function has Mailtrap credentials."""

import logging
from dataclasses import dataclass
from typing import Any, Literal
from urllib.parse import urlsplit
from uuid import uuid4

import httpx
from google.auth.exceptions import GoogleAuthError
from google.auth.transport.requests import Request
from google.oauth2.id_token import fetch_id_token

from app.core.config import Settings

logger = logging.getLogger(__name__)


@dataclass(frozen=True)
class DeliveryResult:
    status: Literal[
        "PROVIDER_ACCEPTED", "FAILED_PERMANENT", "RETRYABLE", "OUTCOME_UNKNOWN"
    ]
    provider_message_id: str | None = None
    error_code: str | None = None

    def __bool__(self) -> bool:
        return self.status == "PROVIDER_ACCEPTED"


def deliver_mail(
    settings: Settings,
    *,
    recipient: str,
    event: str,
    outbox_id: str,
    data: dict[str, Any],
) -> DeliveryResult:
    base = settings.mail_function_url.strip().rstrip("/")
    try:
        origin = urlsplit(base)
        if (
            not origin.hostname
            or origin.username
            or origin.path
            or origin.query
            or origin.fragment
        ):
            return DeliveryResult("OUTCOME_UNKNOWN", error_code="MAIL_CONFIGURATION")
        headers = {}
        if origin.scheme == "https":
            headers["Authorization"] = f"Bearer {fetch_id_token(Request(), base)}"
        elif not (
            origin.scheme == "http"
            and origin.hostname in {"localhost", "127.0.0.1"}
            and settings.app_env in {"dev", "test"}
        ):
            return DeliveryResult("OUTCOME_UNKNOWN", error_code="MAIL_CONFIGURATION")
        response = httpx.post(
            f"{base}/v1/send-mail",
            headers=headers,
            json={
                "version": 1,
                "request_id": uuid4().hex,
                "outbox_id": outbox_id,
                "environment": settings.app_env,
                "event_type": event,
                "recipient": recipient,
                "template_data": data,
            },
            timeout=12,
            follow_redirects=False,
        )
        result = response.json() if response.is_success else None
        if isinstance(result, dict) and result.get("outbox_id") == outbox_id:
            if result.get("status") == "PROVIDER_ACCEPTED":
                provider_id = result.get("provider_message_id")
                return DeliveryResult(
                    "PROVIDER_ACCEPTED",
                    provider_id
                    if isinstance(provider_id, str) and len(provider_id) <= 255
                    else None,
                )
            if result.get("status") == "FAILED_PERMANENT":
                return DeliveryResult(
                    "FAILED_PERMANENT", error_code="PROVIDER_REJECTED"
                )
            if result.get("status") == "RETRYABLE":
                return DeliveryResult("RETRYABLE", error_code="PROVIDER_RATE_LIMITED")
    except (GoogleAuthError, httpx.HTTPError, OSError, ValueError):
        pass
    logger.warning("Mail delivery not confirmed: event=%s id=%s", event, outbox_id)
    return DeliveryResult("OUTCOME_UNKNOWN", error_code="PROVIDER_UNCONFIRMED")


def send_mail(
    settings: Settings,
    *,
    recipient: str,
    event: str,
    outbox_id: str,
    data: dict[str, Any],
) -> bool:
    """Compatibility API for existing auth flows; never changes their bool result."""
    return bool(
        deliver_mail(
            settings, recipient=recipient, event=event, outbox_id=outbox_id, data=data
        )
    )
