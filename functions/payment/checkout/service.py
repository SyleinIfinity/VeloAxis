import os
from datetime import UTC, datetime
from urllib.parse import urlsplit

import stripe
from checkout.refunds import refund
from checkout.sessions import resolve_session, return_url, session_response
from common.contracts import validate
from flask import Request

SCHEMAS = {
    "/v1/checkout/sessions": "commands/create-checkout",
    "/v1/checkout/session-status": "commands/inspect-checkout",
    "/v1/checkout/session-expire": "commands/expire-checkout",
    "/v1/checkout/refunds": "commands/refund-payment",
}


def checkout(request: Request) -> tuple[dict, int]:
    schema = SCHEMAS.get(request.path)
    if not schema or request.method != "POST":
        return {"code": "NOT_FOUND"}, 404
    key = os.getenv("STRIPE_SECRET_KEY", "")
    if not key.startswith(("sk_test_", "rk_test_")):
        return {"code": "SANDBOX_UNAVAILABLE"}, 503
    payload = request.get_json(silent=True)
    if not validate(schema, payload):
        return {"code": "INVALID_CONTRACT"}, 422

    environment = os.getenv("APP_ENV", "dev")
    if payload["environment"] != environment:
        return {"code": "ENVIRONMENT_MISMATCH"}, 422
    metadata = {
        name: payload[name] for name in ("order_id", "payment_id", "environment")
    }
    client = stripe.StripeClient(
        key, http_client=stripe.RequestsClient(timeout=4), max_network_retries=0
    )
    try:
        if schema == "commands/refund-payment":
            return refund(client, payload, metadata)
        sessions = client.v1.checkout.sessions
        if schema == "commands/create-checkout":
            amount = sum(
                item["unit_amount"] * item["quantity"] for item in payload["items"]
            )
            expires_at = int(datetime.fromisoformat(payload["expires_at"]).timestamp())
            seconds_remaining = expires_at - int(datetime.now(UTC).timestamp())
            if (
                amount != payload["expected_amount"]
                or not 1800 <= seconds_remaining <= 86400
            ):
                return {"code": "INVALID_CHECKOUT"}, 422
            if payload["return_url_profile"] != "storefront":
                return {"code": "UNKNOWN_RETURN_PROFILE"}, 422
            try:
                success_url = return_url(
                    os.getenv("CHECKOUT_SUCCESS_URL", ""),
                    payload["order_id"],
                    "success",
                )
                cancel_url = return_url(
                    os.getenv("CHECKOUT_CANCEL_URL", ""),
                    payload["order_id"],
                    "cancelled",
                )
            except ValueError:
                return {"code": "CHECKOUT_UNCONFIGURED"}, 503
            if urlsplit(success_url).netloc != urlsplit(cancel_url).netloc:
                return {"code": "CHECKOUT_UNCONFIGURED"}, 503
            session = sessions.create(
                {
                    "mode": "payment",
                    "line_items": [
                        {
                            "price_data": {
                                "currency": "vnd",
                                "product_data": {"name": item["name"]},
                                "unit_amount": item["unit_amount"],
                            },
                            "quantity": item["quantity"],
                        }
                        for item in payload["items"]
                    ],
                    "metadata": metadata,
                    "payment_intent_data": {"metadata": metadata},
                    "success_url": success_url,
                    "cancel_url": cancel_url,
                    "expires_at": expires_at,
                },
                options={"idempotency_key": payload["idempotency_key"]},
            ).to_dict()
        else:
            session = resolve_session(client, payload, metadata)
            if session is None:
                code = (
                    "SESSION_MISMATCH"
                    if payload.get("session_id")
                    else "REVIEW_REQUIRED"
                )
                return {"code": code}, 409
            if schema == "commands/expire-checkout" and session["status"] == "open":
                if session["payment_status"] != "unpaid":
                    return {"code": "REVIEW_REQUIRED"}, 409
                session = sessions.expire(payload["session_id"]).to_dict()
                if session.get("id") != payload["session_id"]:
                    return {"code": "SESSION_MISMATCH"}, 409
        return session_response(session, metadata)
    except (stripe.StripeError, KeyError, OverflowError, TypeError, ValueError):
        return {"code": "STRIPE_RESULT_UNCONFIRMED"}, 502
