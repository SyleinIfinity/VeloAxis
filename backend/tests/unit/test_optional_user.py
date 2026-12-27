from types import SimpleNamespace
from unittest.mock import Mock

import pytest
from fastapi import HTTPException, Request
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.modules.auth import dependencies
from app.modules.users.models import User


def request(cookie: bytes) -> Request:
    settings = Settings(_env_file=None, session_cookie_name="custom_session")
    return Request(
        {
            "type": "http",
            "app": SimpleNamespace(state=SimpleNamespace(settings=settings)),
            "headers": [(b"cookie", cookie)],
        }
    )


def test_optional_auth_uses_configured_cookie_name(monkeypatch):
    user = User(username="test-optional")
    authenticate = Mock(return_value=user)
    monkeypatch.setattr(dependencies, "get_current_user", authenticate)
    db = Mock(spec=Session)
    assert dependencies.get_optional_user(request(b"veloaxis_session=old"), db) is None
    authenticate.assert_not_called()
    configured = request(b"custom_session=valid")
    assert dependencies.get_optional_user(configured, db) is user
    authenticate.assert_called_once_with(configured, db)


@pytest.mark.parametrize("status", [401, 403, 503])
def test_optional_auth_only_falls_back_on_auth_failures(monkeypatch, status):
    monkeypatch.setattr(
        dependencies,
        "get_current_user",
        Mock(side_effect=HTTPException(status, "Test rejection")),
    )
    current = request(b"custom_session=old")
    if status in {401, 403}:
        assert dependencies.get_optional_user(current, Mock(spec=Session)) is None
    else:
        with pytest.raises(HTTPException) as caught:
            dependencies.get_optional_user(current, Mock(spec=Session))
        assert caught.value.status_code == 503
