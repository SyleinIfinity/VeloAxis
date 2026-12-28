import json
from pathlib import Path
from unittest.mock import Mock

import httpx
import pytest
from jsonschema import Draft202012Validator, FormatChecker

from app.core.config import Settings
from app.integrations.mail import client

ORIGIN = "https://mail.test"
ARGS = {
    "recipient": "user@example.test",
    "event": "EMAIL_VERIFY",
    "outbox_id": "test-mail",
    "data": {"otp_code": "012345", "expires_minutes": 5},
}


def test_mail_uses_private_origin_identity_and_contract(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    identity = Mock(return_value="test-identity")
    post = Mock(
        return_value=httpx.Response(
            200, json={"outbox_id": "test-mail", "status": "PROVIDER_ACCEPTED"}
        )
    )
    monkeypatch.setattr(client, "fetch_id_token", identity)
    monkeypatch.setattr(client.httpx, "post", post)
    settings = Settings(_env_file=None, mail_function_url=ORIGIN + "/", app_env="demo")
    assert client.send_mail(settings, **ARGS)
    assert identity.call_args.args[1] == ORIGIN
    assert post.call_args.args == (ORIGIN + "/v1/send-mail",)
    options = post.call_args.kwargs
    assert options["headers"] == {"Authorization": "Bearer test-identity"}
    assert not options["follow_redirects"]
    schema = (
        Path(__file__).resolve().parents[3]
        / "contracts/commands/send-mail.v1.schema.json"
    )
    Draft202012Validator(
        json.loads(schema.read_text()), format_checker=FormatChecker()
    ).validate(options["json"])
    assert options["json"]["environment"] == "demo"


@pytest.mark.parametrize(
    "outcome",
    [
        httpx.Response(200, json={"outbox_id": "other", "status": "PROVIDER_ACCEPTED"}),
        httpx.Response(
            200, json={"outbox_id": "test-mail", "status": "OUTCOME_UNKNOWN"}
        ),
        httpx.Response(503),
        httpx.Response(200, text="invalid"),
        httpx.ReadTimeout("timeout"),
    ],
)
def test_mail_does_not_retry_or_expose_proofs(
    monkeypatch: pytest.MonkeyPatch,
    outcome: httpx.Response | Exception,
    caplog: pytest.LogCaptureFixture,
) -> None:
    post = Mock(side_effect=[outcome])
    monkeypatch.setattr(client.httpx, "post", post)
    settings = Settings(
        _env_file=None, mail_function_url="http://127.0.0.1:8081", app_env="test"
    )
    assert not client.send_mail(settings, **ARGS)
    post.assert_called_once()
    assert "012345" not in caplog.text and "user@example.test" not in caplog.text
    assert not client.send_mail(
        Settings(_env_file=None, mail_function_url="http://mail.test"), **ARGS
    )
    post.assert_called_once()
