import os

import pytest
from pydantic import SecretStr

from scripts.isolated_db import isolated_dsn


@pytest.fixture(scope="session")
def test_database_url() -> SecretStr:
    url = os.getenv("TEST_DATABASE_URL")
    if not url:
        pytest.skip("Requires TEST_DATABASE_URL for isolated PostgreSQL")
    return SecretStr(isolated_dsn())


@pytest.fixture
def mailbox(monkeypatch: pytest.MonkeyPatch) -> dict[str, dict]:
    """Only replace the mail transport. Tests still issue and consume real DB proofs."""
    from app.integrations.mail import client

    messages: dict[str, dict] = {}

    def capture(settings, *, recipient, event, outbox_id, data) -> bool:
        messages[recipient] = {"event": event, "id": outbox_id, **data}
        return True

    monkeypatch.setattr(client, "send_mail", capture)
    return messages
