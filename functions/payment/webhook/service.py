import os
from datetime import UTC, datetime
from urllib.parse import urlsplit

import requests
import stripe
from common.contracts import validate
from google.auth.exceptions import GoogleAuthError
from google.auth.transport.requests import Request
from google.oauth2 import id_token


def webhook(request):
    if request.path != "/" or request.method != "POST":
        return {"code": "NOT_FOUND"}, 404
    secret = os.getenv("STRIPE_WEBHOOK_SECRET")
    target = os.getenv("PAYMENT_EVENT_URL")
    audience = os.getenv("PAYMENT_EVENT_AUDIENCE")
    if not secret or not target or not audience or urlsplit(target).scheme != "https":
        return {"code": "WEBHOOK_UNCONFIGURED"}, 503
    try:
        event = stripe.Webhook.construct_event(
            request.get_data(), request.headers.get("Stripe-Signature", ""), secret
        )
    except (ValueError, stripe.SignatureVerificationError):
        return {"code": "INVALID_WEBHOOK"}, 400
    if event.livemode:
        return {"code": "LIVE_EVENT_REJECTED"}, 400

    obj = event.data.object.to_dict()
    metadata = obj.get("metadata") or {}
    payload = {
        "version": 1,
        "request_id": event.id,
        "provider": "STRIPE",
        "environment": os.getenv("APP_ENV", "dev"),
        "provider_event_id": event.id,
        "event_type": event.type,
        "object_id": obj["id"],
        "event_created_at": datetime.fromtimestamp(event.created, UTC).isoformat(),
    }
    if obj["object"] == "checkout.session":
        payload["session_id"] = obj["id"]
        if obj.get("payment_intent"):
            payload["intent_id"] = obj["payment_intent"]
    elif obj["object"] == "payment_intent":
        payload["intent_id"] = obj["id"]
    for field in ("order_id", "payment_id"):
        if metadata.get(field):
            payload[field] = metadata[field]
    if not validate("events/verified-payment-event", payload):
        return {"code": "INVALID_EVENT"}, 400

    try:
        token = id_token.fetch_id_token(Request(), audience)
        response = requests.post(
            target,
            json=payload,
            headers={"Authorization": f"Bearer {token}"},
            timeout=8,
            allow_redirects=False,
        )
    except (ValueError, GoogleAuthError, requests.RequestException):
        return {"code": "EVENT_NOT_ACCEPTED"}, 503
    if not 200 <= response.status_code < 300:
        return {"code": "EVENT_NOT_ACCEPTED"}, 503
    return "", 204
