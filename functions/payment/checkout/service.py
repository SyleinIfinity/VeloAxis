import os
from datetime import UTC, datetime

import stripe
from common.contracts import validate

SCHEMAS = {
    "/v1/checkout/sessions": "commands/create-checkout",
    "/v1/checkout/session-status": "commands/inspect-checkout",
    "/v1/checkout/session-expire": "commands/expire-checkout",
}


def checkout(request):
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
    client = stripe.StripeClient(key)
    sessions = client.v1.checkout.sessions
    try:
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
            success_url = os.getenv("CHECKOUT_SUCCESS_URL")
            cancel_url = os.getenv("CHECKOUT_CANCEL_URL")
            if not success_url or not cancel_url:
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
            )
        else:
            session_id = payload.get("session_id")
            if not session_id:
                return {"code": "REVIEW_REQUIRED"}, 409
            session = sessions.retrieve(session_id)
            actual_metadata = session.metadata.to_dict() if session.metadata else {}
            if any(
                actual_metadata.get(name) != value for name, value in metadata.items()
            ):
                return {"code": "SESSION_MISMATCH"}, 409
            if schema == "commands/expire-checkout" and session.status == "open":
                session = sessions.expire(session_id)
    except stripe.StripeError:
        return {"code": "STRIPE_RESULT_UNCONFIRMED"}, 502

    return {
        "session_id": session.id,
        "checkout_url": session.url,
        "expires_at": datetime.fromtimestamp(session.expires_at, UTC).isoformat(),
        "status": session.status,
        "payment_status": session.payment_status,
        "intent_id": session.payment_intent,
        "amount_total": session.amount_total,
        "currency": session.currency,
        "metadata": session.metadata.to_dict() if session.metadata else {},
    }
