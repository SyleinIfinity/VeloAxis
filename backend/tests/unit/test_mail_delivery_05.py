"""Preserve the provider's definite failure vs ambiguous result at the boundary."""

import httpx
import pytest

from app.core.config import Settings
from app.integrations.mail import client


@pytest.mark.parametrize(
    ("body", "expected"),
    [
        (
            {
                "outbox_id": "same",
                "status": "PROVIDER_ACCEPTED",
                "provider_message_id": "fake-123",
            },
            "PROVIDER_ACCEPTED",
        ),
        ({"outbox_id": "same", "status": "FAILED_PERMANENT"}, "FAILED_PERMANENT"),
        ({"outbox_id": "same", "status": "RETRYABLE"}, "RETRYABLE"),
        ({"outbox_id": "other", "status": "RETRYABLE"}, "OUTCOME_UNKNOWN"),
        ({"outbox_id": "other", "status": "PROVIDER_ACCEPTED"}, "OUTCOME_UNKNOWN"),
        ({"outbox_id": "same", "status": "OUTCOME_UNKNOWN"}, "OUTCOME_UNKNOWN"),
    ],
)
def test_provider_result_is_correlated_and_never_inferred(monkeypatch, body, expected):
    def post(*args, **kwargs):
        assert kwargs["follow_redirects"] is False
        return httpx.Response(200, json=body)

    monkeypatch.setattr(client.httpx, "post", post)
    result = client.deliver_mail(
        Settings(
            _env_file=None, app_env="test", mail_function_url="http://127.0.0.1:8082"
        ),
        recipient="fixture@example.test",
        event="VOUCHER_GRANTED",
        outbox_id="same",
        data={},
    )
    assert result.status == expected
    assert bool(result) == (expected == "PROVIDER_ACCEPTED")
    if expected == "PROVIDER_ACCEPTED":
        assert result.provider_message_id == "fake-123"
    if expected == "RETRYABLE":
        assert result.error_code == "PROVIDER_RATE_LIMITED"


def test_timeout_is_unknown_and_not_retryable(monkeypatch):
    def post(*args, **kwargs):
        raise httpx.ReadTimeout("simulated timeout")

    monkeypatch.setattr(client.httpx, "post", post)
    result = client.deliver_mail(
        Settings(
            _env_file=None, app_env="test", mail_function_url="http://127.0.0.1:8082"
        ),
        recipient="fixture@example.test",
        event="VOUCHER_GRANTED",
        outbox_id="same",
        data={},
    )
    assert result.status == "OUTCOME_UNKNOWN" and not result
