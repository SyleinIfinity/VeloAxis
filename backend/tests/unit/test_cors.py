from fastapi.testclient import TestClient

from app.core.config import Settings
from app.main import CORS_ALLOWED_ORIGINS, create_app


def test_cors_allows_only_deployed_frontend_origins() -> None:
    with TestClient(create_app(Settings(_env_file=None, database_url=None))) as client:
        for origin in CORS_ALLOWED_ORIGINS:
            response = client.options(
                "/api/v1/health/live",
                headers={
                    "Origin": origin,
                    "Access-Control-Request-Method": "GET",
                },
            )
            assert response.status_code == 200
            assert response.headers["access-control-allow-origin"] == origin

        rejected = client.options(
            "/api/v1/health/live",
            headers={
                "Origin": "https://unapproved.example",
                "Access-Control-Request-Method": "GET",
            },
        )
        assert rejected.status_code == 400
        assert "access-control-allow-origin" not in rejected.headers
