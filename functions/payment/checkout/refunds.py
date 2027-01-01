"""RefundPayment v1. Only an explicit create can initiate a full TEST refund."""

from typing import Any

import stripe


def refund(
    client: stripe.StripeClient, payload: dict[str, Any], metadata: dict[str, str]
) -> tuple[dict[str, Any], int]:
    key = payload["idempotency_key"]
    known = payload["refund_id"]
    create = payload["operation"] == "create"
    if (
        key != f"refund:{metadata['payment_id']}"
        or (create and known)
        or type(payload["amount"]) is not int
    ):
        return {"code": "INVALID_REFUND_REQUEST"}, 422

    intent_id = payload["intent_id"]
    intent = client.v1.payment_intents.retrieve(intent_id).to_dict()
    stored = intent.get("metadata")
    amount = payload["amount"]
    if (
        intent.get("id") != intent_id
        or intent.get("livemode") is not False
        or intent.get("status") != "succeeded"
        or intent.get("currency") != "vnd"
        or intent.get("amount") != amount
        or intent.get("amount_received") != amount
        or not isinstance(stored, dict)
        or any(stored.get(k) != v for k, v in metadata.items())
    ):
        return {"code": "PAYMENT_MISMATCH"}, 409

    refunds = client.v1.refunds
    proof = {**metadata, "idempotency_key": key}
    if known:
        result = refunds.retrieve(known)
    else:
        # A response can be lost after Stripe accepts the refund. Even after
        # provider idempotency expires, an existing refund must prevent reissue.
        prior = refunds.list({"payment_intent": intent_id, "limit": 2})
        if prior.has_more or len(prior.data) > 1:
            return {"code": "REVIEW_REQUIRED"}, 409
        if prior.data:
            result = prior.data[0]
        elif create:
            result = refunds.create(
                {"payment_intent": intent_id, "amount": amount, "metadata": proof},
                options={"idempotency_key": key},
            )
        else:
            return {"code": "REVIEW_REQUIRED"}, 409

    data = result.to_dict()
    tags = data.get("metadata")
    reference = data.get("id")
    if (
        not isinstance(reference, str)
        or not reference.startswith("re_")
        or (known and known != reference)
        or data.get("payment_intent") != intent_id
        or data.get("currency") != "vnd"
        or data.get("amount") != amount
        or not isinstance(tags, dict)
        or any(tags.get(k) != v for k, v in proof.items())
    ):
        return {"code": "REFUND_MISMATCH"}, 409
    return {
        **proof,
        "intent_id": intent_id,
        "refund_id": reference,
        "amount": amount,
        "currency": "VND",
        "status": data.get("status") or "pending",
    }, 200
