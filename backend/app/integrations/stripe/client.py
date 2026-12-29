"""Stripe Checkout Cloud Run client (CreateCheckout / InspectCheckout / ExpireCheckout v1)."""

from __future__ import annotations

import logging
from datetime import datetime
from typing import Any
from urllib.parse import urlsplit
from uuid import uuid4

import httpx
from google.auth.exceptions import GoogleAuthError
from google.auth.transport.requests import Request
from google.oauth2.id_token import fetch_id_token

from app.core.config import Settings

logger = logging.getLogger(__name__)


class StripeClientError(RuntimeError):
    """Definite failure before a Stripe Checkout session was created."""


class StripeUncertainError(StripeClientError):
    """Network timeout or 502/503 where Stripe session creation outcome is unconfirmed."""


def _validate_origin(settings: Settings, raw_url: str) -> str:
    base = raw_url.strip().rstrip("/")
    if not base:
        raise StripeClientError("CHECKOUT_FUNCTION_URL is not configured")
    origin = urlsplit(base)
    if (
        not origin.hostname
        or origin.username
        or origin.password
        or origin.path
        or origin.query
        or origin.fragment
    ):
        raise StripeClientError("CHECKOUT_FUNCTION_URL must be an origin without path")
    if origin.scheme == "https":
        return base
    if (
        origin.scheme == "http"
        and origin.hostname in {"localhost", "127.0.0.1"}
        and settings.app_env in {"dev", "test"}
    ):
        return base
    raise StripeClientError(
        "CHECKOUT_FUNCTION_URL must use HTTPS outside local dev/test"
    )


def _auth_headers(base_url: str) -> dict[str, str]:
    origin = urlsplit(base_url)
    if origin.scheme == "https":
        token = fetch_id_token(Request(), base_url)
        return {"Authorization": f"Bearer {token}"}
    return {}


def _post_command(
    settings: Settings, path: str, payload: dict[str, Any]
) -> dict[str, Any]:
    base = _validate_origin(settings, settings.checkout_function_url)
    try:
        headers = _auth_headers(base)
        resp = httpx.post(
            f"{base}{path}",
            headers=headers,
            json=payload,
            timeout=15,
            follow_redirects=False,
        )
    except GoogleAuthError as exc:
        logger.warning("Stripe function auth error (%s): %s", path, exc)
        raise StripeClientError(f"Checkout function auth failed: {exc}") from exc
    except (httpx.TimeoutException, httpx.TransportError) as exc:
        logger.warning("Stripe function transport uncertain (%s): %s", path, exc)
        raise StripeUncertainError(
            f"Checkout function outcome uncertain: {exc}"
        ) from exc

    if resp.status_code >= 500 or resp.status_code == 408:
        raise StripeUncertainError(
            f"Checkout function returned uncertain status {resp.status_code}"
        )
    if not resp.is_success:
        raise StripeClientError(
            f"Checkout function rejected request ({resp.status_code})"
        )
    try:
        data = resp.json()
    except ValueError as exc:
        raise StripeUncertainError(
            "Invalid JSON response from checkout function"
        ) from exc
    if not isinstance(data, dict):
        raise StripeUncertainError("Unexpected response shape from checkout function")
    return data


def create_checkout_session(
    settings: Settings,
    *,
    order_id: str,
    payment_id: str,
    idempotency_key: str,
    expected_amount: int,
    items: list[dict[str, Any]],
    expires_at: datetime,
) -> dict[str, Any]:
    return _post_command(
        settings,
        "/v1/checkout/sessions",
        {
            "version": 1,
            "request_id": uuid4().hex,
            "environment": settings.app_env,
            "order_id": order_id,
            "payment_id": payment_id,
            "idempotency_key": idempotency_key,
            "currency": "VND",
            "expected_amount": expected_amount,
            "items": items,
            "expires_at": expires_at.isoformat(),
            "return_url_profile": "storefront",
        },
    )


def inspect_checkout_session(
    settings: Settings,
    *,
    order_id: str,
    payment_id: str,
    session_id: str | None = None,
    intent_id: str | None = None,
) -> dict[str, Any]:
    payload: dict[str, Any] = {
        "version": 1,
        "request_id": uuid4().hex,
        "environment": settings.app_env,
        "order_id": order_id,
        "payment_id": payment_id,
    }
    if session_id:
        payload["session_id"] = session_id
    if intent_id:
        payload["intent_id"] = intent_id
    return _post_command(settings, "/v1/checkout/session-status", payload)


def expire_checkout_session(
    settings: Settings,
    *,
    order_id: str,
    payment_id: str,
    session_id: str,
) -> dict[str, Any]:
    return _post_command(
        settings,
        "/v1/checkout/session-expire",
        {
            "version": 1,
            "request_id": uuid4().hex,
            "environment": settings.app_env,
            "order_id": order_id,
            "payment_id": payment_id,
            "session_id": session_id,
        },
    )


def refund_command(
    settings: Settings,
    *,
    operation: str,
    order_id: str,
    payment_id: str,
    intent_id: str,
    idempotency_key: str,
    amount: int,
    refund_id: str | None,
) -> dict[str, Any]:
    """Versioned private Function command. Only the Function can call Stripe."""
    return _post_command(
        settings,
        "/v1/checkout/refunds",
        {
            "version": 1,
            "request_id": uuid4().hex,
            "environment": settings.app_env,
            "operation": operation,
            "order_id": order_id,
            "payment_id": payment_id,
            "intent_id": intent_id,
            "idempotency_key": idempotency_key,
            "amount": amount,
            "currency": "VND",
            "refund_id": refund_id,
        },
    )
