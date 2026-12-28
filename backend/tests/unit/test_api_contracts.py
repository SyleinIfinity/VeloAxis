"""Verify Mục 07 API Contract: error envelope, request_id, validation redaction, OpenAPI."""

from __future__ import annotations

from fastapi.testclient import TestClient

from app.core.config import Settings
from app.db.session import get_db
from app.main import create_app
from app.modules.auth.dependencies import require_customer


def _client() -> TestClient:
    app = create_app(Settings(_env_file=None, app_env="test", database_url=None))
    return TestClient(app)


def test_http_errors_use_unified_envelope_and_request_id() -> None:
    with _client() as client:
        resp = client.get("/api/v1/does-not-exist")
        assert resp.status_code == 404
        req_id = resp.headers.get("x-request-id")
        assert req_id
        body = resp.json()
        assert body["code"] == "HTTP_404"
        assert isinstance(body["message"], str) and body["message"]
        assert body["request_id"] == req_id


def test_validation_errors_use_unified_envelope_and_never_echo_raw_input() -> None:
    secret_input = "super-secret-invalid-payload-999"
    app = create_app(Settings(_env_file=None, app_env="test", database_url=None))
    from app.integrations.locations import get_locations

    app.dependency_overrides[get_locations] = lambda: [object()]
    app.dependency_overrides[get_db] = lambda: None
    app.dependency_overrides[require_customer] = lambda: object()
    with TestClient(app) as client:
        # Both auth routes and non-auth routes must return the same 422 envelope without raw input
        for path, payload in (
            ("/api/v1/auth/login", {"username": secret_input}),
            (
                "/api/v1/orders",
                {"items": [], "recipient": {"full_name": secret_input}},
            ),
        ):
            resp = client.post(
                path,
                headers={"X-Requested-With": "VeloAxis"},
                json=payload,
            )
            assert resp.status_code == 422
            body = resp.json()
            assert body["code"] == "VALIDATION_ERROR"
            assert body["request_id"] == resp.headers.get("x-request-id")
            assert isinstance(body["details"], list) and body["details"]
            assert secret_input not in resp.text
            for item in body["details"]:
                assert set(item.keys()) == {"loc", "msg", "type"}


def test_openapi_metadata_and_no_internal_routes_exposed() -> None:
    app = create_app(Settings(_env_file=None, app_env="test", database_url=None))
    schema = app.openapi()
    assert schema["info"]["title"] == "VeloAxis API"
    assert schema["info"]["version"] == "0.6.0"
    assert not any(p.startswith("/internal/") for p in schema["paths"])
    assert "/api/v1/auth/staff/activate" not in schema["paths"]
