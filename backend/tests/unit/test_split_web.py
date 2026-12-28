import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError

from app.core.config import Settings
from app.main import create_app

SHOP = "https://shop.example.test"
OFFICE = "https://office.example.test"


def settings(**options: str) -> Settings:
    return Settings(
        _env_file=None,
        app_env="test",
        database_url=None,
        public_web_url=SHOP,
        **options,
    )


@pytest.mark.parametrize(
    "url",
    [
        "http://public.example",
        "https://user@office.test",
        OFFICE + "/login",
        OFFICE + "?test=1",
    ],
)
def test_backoffice_requires_a_trusted_origin(url: str) -> None:
    with pytest.raises(ValidationError):
        settings(backoffice_url=url)


def test_apps_cannot_share_an_origin() -> None:
    with pytest.raises(ValueError, match="different origins"):
        with TestClient(create_app(settings(backoffice_url=SHOP))):
            pass


def test_browser_sessions_use_distinct_origins() -> None:
    config = settings(backoffice_url=OFFICE + "/")
    assert config.backoffice_url == OFFICE
    with TestClient(create_app(config)) as client:
        for origin, permitted, blocked in [
            (SHOP, "me", "internal/me"),
            (OFFICE, "internal/me", "me"),
            (SHOP, "auth/login", "internal/auth/login"),
            (OFFICE, "admin/products", "checkout/quote"),
            (SHOP, "auth/register", "staff/orders"),
            (SHOP, "media", "operations/voucher-releases"),
            (OFFICE, "media", "orders"),
        ]:
            headers = {"Origin": origin, "Access-Control-Request-Method": "POST"}
            response = client.options(f"/api/v1/{permitted}", headers=headers)
            assert response.headers["access-control-allow-origin"] == origin
            assert response.headers["access-control-allow-credentials"] == "true"
            refused = client.options(f"/api/v1/{blocked}", headers=headers)
            assert "access-control-allow-origin" not in refused.headers
            assert (
                client.post(
                    f"/api/v1/{blocked}", headers={"Origin": origin}
                ).status_code
                == 403
            )
        assert (
            "access-control-allow-origin"
            not in client.options(
                "/internal/v1/payment-events",
                headers={"Origin": OFFICE, "Access-Control-Request-Method": "POST"},
            ).headers
        )
