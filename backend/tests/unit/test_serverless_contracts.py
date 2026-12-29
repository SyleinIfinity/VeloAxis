"""Verify Mục 09 Serverless Contracts: FastAPI <-> Mailtrap & Stripe Functions v1."""

from __future__ import annotations

import json
from datetime import UTC, datetime, timedelta
from pathlib import Path
from unittest.mock import Mock
from uuid import uuid4

import httpx
import pytest
from jsonschema import Draft202012Validator, FormatChecker

from app.core.config import Settings
from app.integrations.stripe import client as stripe_client
from app.modules.notifications.models import EmailOutbox
from app.modules.notifications.service import build_send_mail_command
from app.modules.payments.schemas import PaymentWebhookEventRequest

CONTRACTS = Path(__file__).resolve().parents[3] / "contracts"


def _validator(rel_path: str) -> Draft202012Validator:
    schema = json.loads((CONTRACTS / rel_path).read_text(encoding="utf-8"))
    return Draft202012Validator(schema, format_checker=FormatChecker())


def test_outbox_staff_invited_and_voucher_granted_match_send_mail_contract() -> None:
    validator = _validator("commands/send-mail.v1.schema.json")

    staff_outbox = EmailOutbox(
        id=uuid4(),
        event_type="STAFF_INVITED",
        dedup_key="staff_invite:1",
        recipient="staff@example.test",
        payload={
            "username": "nv01",
            "full_name": "Nguyễn An",
            "employee_code": "NV-000012",
            "activation_url": "https://office.veloaxis.liems.io.vn/staff/activate?token=abc",
            "expires_hours": 48,
        },
        environment="dev",
        mail_mode="LIVE",
    )
    event, data = build_send_mail_command(staff_outbox)
    assert event == "STAFF_INVITATION"
    assert data["invite_url"].startswith("https://office.veloaxis.liems.io.vn/")
    assert data["user_code"] == "NV-000012"
    assert data["expires_minutes"] == 2880
    validator.validate(
        {
            "version": 1,
            "request_id": "req-staff-1",
            "environment": "dev",
            "outbox_id": str(staff_outbox.id),
            "event_type": event,
            "recipient": staff_outbox.recipient,
            "template_data": data,
        }
    )

    voucher_outbox = EmailOutbox(
        id=uuid4(),
        event_type="VOUCHER_GRANTED",
        dedup_key="voucher-granted:1",
        recipient="buyer@example.test",
        payload={
            "voucher_code": "VX-7K9M-2Q8P",
            "title": "Ưu đãi mùa hè",
            "customer_name": "Phan Văn Khánh",
        },
        environment="dev",
        mail_mode="LIVE",
    )
    v_event, v_data = build_send_mail_command(voucher_outbox)
    assert v_event == "VOUCHER_GRANTED"
    assert v_data["release_name"] == "Ưu đãi mùa hè"
    validator.validate(
        {
            "version": 1,
            "request_id": "req-voucher-1",
            "environment": "dev",
            "outbox_id": str(voucher_outbox.id),
            "event_type": v_event,
            "recipient": voucher_outbox.recipient,
            "template_data": v_data,
        }
    )

    order_outbox = EmailOutbox(
        id=uuid4(),
        event_type="ORDER_PAYMENT_SUCCEEDED",
        dedup_key="order_paid:1",
        recipient="buyer@example.test",
        payload={
            "order_number": "VA-020261",
            "customer_name": "Khánh",
            "total_amount": 15490000,
            "items": [
                {"name": "Giant Contend 3", "quantity": 1, "unit_price": 15490000}
            ],
            "ignored_bool": True,
        },
        environment="dev",
        mail_mode="LIVE",
    )
    o_event, o_data = build_send_mail_command(order_outbox)
    assert o_event == "ORDER_PAYMENT_SUCCEEDED"
    assert "ignored_bool" not in o_data
    assert len(o_data["items"]) == 1
    validator.validate(
        {
            "version": 1,
            "request_id": "req-order-1",
            "environment": "dev",
            "outbox_id": str(order_outbox.id),
            "event_type": o_event,
            "recipient": order_outbox.recipient,
            "template_data": o_data,
        }
    )


def test_stripe_client_commands_match_v1_schemas_and_enforce_https(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    identity = Mock(return_value="oidc-stripe-token")
    post = Mock(
        return_value=httpx.Response(
            200,
            json={
                "session_id": "cs_test_1",
                "status": "open",
                "checkout_url": "https://checkout.stripe.com/c/pay/cs_test_1",
            },
        )
    )
    monkeypatch.setattr(stripe_client, "fetch_id_token", identity)
    monkeypatch.setattr(stripe_client.httpx, "post", post)

    settings = Settings(
        _env_file=None,
        app_env="dev",
        checkout_function_url="https://checkout.veloaxis.test/",
    )
    order_id = str(uuid4())
    payment_id = str(uuid4())

    stripe_client.create_checkout_session(
        settings,
        order_id=order_id,
        payment_id=payment_id,
        idempotency_key="idem-stripe-1",
        expected_amount=15000000,
        items=[{"name": "VeloAxis R1", "quantity": 1, "unit_amount": 15000000}],
        expires_at=datetime.now(UTC) + timedelta(minutes=35),
    )
    _validator("commands/create-checkout.v1.schema.json").validate(
        post.call_args.kwargs["json"]
    )
    assert post.call_args.kwargs["headers"] == {
        "Authorization": "Bearer oidc-stripe-token"
    }

    stripe_client.inspect_checkout_session(
        settings,
        order_id=order_id,
        payment_id=payment_id,
        session_id="cs_test_1",
    )
    _validator("commands/inspect-checkout.v1.schema.json").validate(
        post.call_args.kwargs["json"]
    )

    stripe_client.expire_checkout_session(
        settings,
        order_id=order_id,
        payment_id=payment_id,
        session_id="cs_test_1",
    )
    _validator("commands/expire-checkout.v1.schema.json").validate(
        post.call_args.kwargs["json"]
    )

    for operation in ("create", "inspect"):
        stripe_client.refund_command(
            settings,
            operation=operation,
            order_id=order_id,
            payment_id=payment_id,
            intent_id="pi_test",
            idempotency_key=f"refund:{payment_id}",
            amount=15000000,
            refund_id=None,
        )
        _validator("commands/refund-payment.v1.schema.json").validate(
            post.call_args.kwargs["json"]
        )

    # Reject non-HTTPS remote checkout function URL
    bad_settings = Settings(
        _env_file=None,
        app_env="dev",
        checkout_function_url="http://remote.example",
    )
    with pytest.raises(stripe_client.StripeClientError):
        stripe_client.inspect_checkout_session(
            bad_settings, order_id=order_id, payment_id=payment_id, session_id="cs_1"
        )

    # Timeout maps to StripeUncertainError (distinct from definite StripeClientError)
    monkeypatch.setattr(
        stripe_client.httpx,
        "post",
        Mock(side_effect=httpx.ReadTimeout("timed out")),
    )
    with pytest.raises(stripe_client.StripeUncertainError):
        stripe_client.create_checkout_session(
            settings,
            order_id=order_id,
            payment_id=payment_id,
            idempotency_key="idem-timeout",
            expected_amount=15000000,
            items=[{"name": "VeloAxis R1", "quantity": 1, "unit_amount": 15000000}],
            expires_at=datetime.now(UTC) + timedelta(minutes=35),
        )


def test_verified_payment_event_schema_parses_into_fastapi_model() -> None:
    sample = {
        "version": 1,
        "request_id": "evt_123",
        "environment": "dev",
        "provider": "STRIPE",
        "payment_mode": "TEST",
        "provider_event_id": "evt_123",
        "event_type": "checkout.session.completed",
        "object_id": "cs_test_123",
        "event_created_at": datetime.now(UTC).isoformat(),
        "session_id": "cs_test_123",
        "intent_id": "pi_test_456",
        "order_id": str(uuid4()),
        "payment_id": str(uuid4()),
        "amount_total": 15490000,
        "currency": "VND",
        "payment_status": "paid",
    }
    _validator("events/verified-payment-event.v1.schema.json").validate(sample)
    parsed = PaymentWebhookEventRequest.model_validate(sample)
    assert parsed.amount_total == 15490000
    assert parsed.currency == "VND"
    assert parsed.payment_status == "paid"
