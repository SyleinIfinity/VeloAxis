"""Resolve a single TEST Checkout Session and build trusted Storefront URLs."""

from datetime import UTC, datetime
from typing import Any
from urllib.parse import parse_qsl, urlencode, urlsplit

import stripe

# Fail closed if the search cannot establish uniqueness in a bounded number of reads.
MAX_LOOKUP_PAGES = 5


def return_url(template: str, order_id: str, outcome: str) -> str:
    """Normalize both the current template and the old session-only redirects."""
    parts = urlsplit(template)
    if (
        parts.scheme != "https"
        or not parts.hostname
        or parts.port not in (None, 443)
        or any(c.isspace() for c in template)
        or parts.username is not None
        or parts.password is not None
        or parts.fragment
        or parts.path != "/account/orders"
        or any(char in parts.netloc for char in "{}\\%")
    ):
        raise ValueError("Invalid Storefront return URL")
    if any(
        k not in {"order_id", "payment", "session_id"}
        for k, _ in parse_qsl(parts.query, keep_blank_values=True)
    ):
        raise ValueError("Unknown Storefront return parameter")
    params = [("payment", outcome), ("order_id", order_id)]
    return parts._replace(query=urlencode(params)).geturl()


def _matches(
    session: dict[str, Any], metadata: dict[str, str], intent_id: str | None
) -> bool:
    actual = session.get("metadata")
    return (
        session.get("livemode") is False
        and isinstance(actual, dict)
        and all(actual.get(k) == v for k, v in metadata.items())
        and (intent_id is None or session.get("payment_intent") == intent_id)
    )


def resolve_session(
    client: stripe.StripeClient, payload: dict[str, Any], metadata: dict[str, str]
) -> dict[str, Any] | None:
    sessions = client.v1.checkout.sessions
    sid = payload.get("session_id")
    intent = payload.get("intent_id")
    if sid:
        session = sessions.retrieve(sid).to_dict()
        if session.get("id") != sid or not _matches(session, metadata, intent):
            return None
        return session

    # Stripe supports a PaymentIntent filter but no metadata filter on sessions.
    # Never guess based on the most recent session, even on a single-match page.
    params: dict[str, Any] = {"limit": 100}
    if intent:
        params["payment_intent"] = intent
    found = None
    for _ in range(MAX_LOOKUP_PAGES):
        page = sessions.list(params.copy())
        for item in page.data:
            candidate = item.to_dict()
            if not _matches(candidate, metadata, intent):
                continue
            if found is not None:
                return None
            found = candidate
        if not page.has_more:
            return found
        if not page.data:
            return None
        params["starting_after"] = page.data[-1].id
    return None


def session_response(
    session: dict[str, Any], metadata: dict[str, str]
) -> tuple[dict[str, Any], int]:
    if not _matches(session, metadata, None) or not session.get("id"):
        return {"code": "STRIPE_RESULT_UNCONFIRMED"}, 502
    return {
        "session_id": session["id"],
        "checkout_url": session.get("url"),
        "expires_at": datetime.fromtimestamp(session["expires_at"], UTC).isoformat(),
        "status": session["status"],
        "payment_status": session["payment_status"],
        "intent_id": session.get("payment_intent"),
        "amount_total": session.get("amount_total"),
        "currency": session.get("currency"),
        "metadata": metadata,
    }, 200
