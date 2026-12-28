"""SendMail v1. Only the private mail function has Mailtrap credentials."""

import logging
from typing import Any
from urllib.parse import urlsplit
from uuid import uuid4

import httpx
from google.auth.exceptions import GoogleAuthError
from google.auth.transport.requests import Request
from google.oauth2.id_token import fetch_id_token

from app.core.config import Settings

logger = logging.getLogger(__name__)


def send_mail(
    settings: Settings,
    *,
    recipient: str,
    event: str,
    outbox_id: str,
    data: dict[str, Any],
) -> bool:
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
            return False
        headers = {}
        if origin.scheme == "https":
            headers["Authorization"] = f"Bearer {fetch_id_token(Request(), base)}"
        elif not (
            origin.scheme == "http"
            and origin.hostname in {"localhost", "127.0.0.1"}
            and settings.app_env in {"dev", "test"}
        ):
            return False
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
        if (
            isinstance(result, dict)
            and result.get("outbox_id") == outbox_id
            and result.get("status") == "PROVIDER_ACCEPTED"
        ):
            return True
    except (GoogleAuthError, httpx.HTTPError, OSError, ValueError):
        pass
    logger.warning("Mail delivery not confirmed: event=%s id=%s", event, outbox_id)
    return False
