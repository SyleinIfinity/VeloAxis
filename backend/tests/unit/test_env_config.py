from __future__ import annotations

import re
from pathlib import Path

import pytest
from pydantic import ValidationError

from app.core.config import Settings

REPO_ROOT = Path(__file__).resolve().parents[3]
ENV_EXAMPLES = (
    REPO_ROOT / "backend/.env.example",
    REPO_ROOT / "backend/.env.test.example",
    REPO_ROOT / "frontend/apps/storefront/.env.example",
    REPO_ROOT / "frontend/apps/backoffice/.env.example",
    REPO_ROOT / "functions/payment/.env.example",
    REPO_ROOT / "functions/send-mail/.env.example",
)

SECRET_ASSIGNMENT_PATTERNS = (
    re.compile(r"^[A-Z0-9_]+=(sk_(test|live)_[A-Za-z0-9]+)", re.MULTILINE),
    re.compile(r"^[A-Z0-9_]+=(whsec_[A-Za-z0-9]+)", re.MULTILINE),
    re.compile(r"^[A-Z0-9_]+=(AIza[0-9A-Za-z_-]{20,})", re.MULTILINE),
    re.compile(r"^[A-Z0-9_]+=(ghp_[0-9A-Za-z]{20,})", re.MULTILINE),
    re.compile(
        r"^(STRIPE_SECRET_KEY|STRIPE_WEBHOOK_SECRET|MAILTRAP_API_TOKEN|"
        r"GOOGLE_CLIENT_SECRET|FACEBOOK_APP_SECRET|DATABASE_URL)=.+$",
        re.MULTILINE,
    ),
)


def _parse_env_keys(path: Path) -> set[str]:
    keys: set[str] = set()
    for line in path.read_text(encoding="utf-8").splitlines():
        stripped = line.strip()
        if not stripped or stripped.startswith("#") or "=" not in stripped:
            continue
        key, _ = stripped.split("=", 1)
        keys.add(key.strip())
    return keys


def test_backend_env_example_documents_every_settings_field() -> None:
    keys = _parse_env_keys(REPO_ROOT / "backend/.env.example")
    expected = {name.upper() for name in Settings.model_fields}
    missing = sorted(expected - keys)
    assert not missing, f"backend/.env.example missing Settings keys: {missing}"


def test_all_env_examples_exist_and_contain_no_secrets() -> None:
    for path in ENV_EXAMPLES:
        assert path.is_file(), f"Missing env template: {path}"
        content = path.read_text(encoding="utf-8")
        for pattern in SECRET_ASSIGNMENT_PATTERNS:
            match = pattern.search(content)
            assert match is None, (
                f"Potential secret value found in {path.relative_to(REPO_ROOT)}: {match.group(0)}"
            )


@pytest.mark.parametrize(
    ("kwargs", "field"),
    [
        ({"public_api_url": "http://api.example.com"}, "PUBLIC_API_URL"),
        ({"public_web_url": "https://shop.example.com/path"}, "PUBLIC_WEB_URL"),
        ({"backoffice_url": "https://user:pass@office.example.com"}, "BACKOFFICE_URL"),
        ({"session_ttl_hours": 0}, "SESSION_TTL_HOURS"),
        ({"oauth_state_ttl_seconds": 5}, "OAUTH_STATE_TTL_SECONDS"),
        ({"provinces_timeout_seconds": 0}, "PROVINCES_TIMEOUT_SECONDS"),
        ({"provinces_cache_ttl_seconds": -1}, "PROVINCES_CACHE_TTL_SECONDS"),
    ],
)
def test_settings_rejects_invalid_origins_and_bounds(
    kwargs: dict[str, object], field: str
) -> None:
    with pytest.raises(ValidationError, match=field):
        Settings(_env_file=None, **kwargs)  # type: ignore[arg-type]


def test_validate_deployment_config_catches_demo_and_split_issues() -> None:
    bad_demo = Settings(
        _env_file=None,
        app_env="demo",
        database_url=None,
        gcs_bucket="gs://bad-bucket/",
        public_api_url="http://127.0.0.1:8000",
        public_web_url="http://127.0.0.1:5180",
        backoffice_url="http://127.0.0.1:5180",
        mail_function_url="http://127.0.0.1:8081",
        checkout_function_url="https://checkout.veloaxis.test",
        google_client_id="only-id",
        cookie_secure=False,
    )
    issues = bad_demo.validate_deployment_config()
    joined = "\n".join(issues)
    assert "GCS_BUCKET" in joined
    assert "BACKOFFICE_URL must use a distinct origin" in joined
    assert "MAIL_FUNCTION_URL must use https://" in joined
    assert "GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET" in joined
    assert "DATABASE_URL is required" in joined
    assert "COOKIE_SECURE cannot be false" in joined
    assert "PAYMENT_WEBHOOK_SERVICE_ACCOUNT is required" in joined
    assert "PAYMENT_EVENT_AUDIENCE is required" in joined


def test_validate_deployment_config_passes_clean_demo_config() -> None:
    good_demo = Settings(
        _env_file=None,
        app_env="demo",
        database_url="postgresql://user:pass@10.0.0.2:5432/veloaxis_demo",
        gcs_bucket="veloaxis-demo-media",
        public_api_url="https://api.veloaxis.example/",
        public_web_url="https://shop.veloaxis.example/",
        backoffice_url="https://office.veloaxis.example/",
        mail_function_url="https://mail.veloaxis.example",
        checkout_function_url="https://checkout.veloaxis.example",
        payment_webhook_service_account="webhook@project.iam.gserviceaccount.com",
        payment_event_audience="https://api.veloaxis.example/internal/v1/payment-events",
        cookie_secure=True,
    )
    assert good_demo.public_api_url == "https://api.veloaxis.example"
    assert good_demo.public_web_url == "https://shop.veloaxis.example"
    assert good_demo.backoffice_url == "https://office.veloaxis.example"
    assert good_demo.validate_deployment_config() == []


def test_invalid_deployment_fails_at_startup():
    from fastapi.testclient import TestClient

    from app.main import create_app

    settings = Settings(_env_file=None, app_env="demo", database_url=None)
    with (
        pytest.raises(RuntimeError, match="DATABASE_URL"),
        TestClient(create_app(settings)),
    ):
        pass
