from fastapi.testclient import TestClient

from app.core.config import Settings
from app.main import create_app


def test_live_without_database() -> None:
    with TestClient(create_app(Settings(_env_file=None, database_url=None))) as client:
        assert client.get("/api/v1/health/live").json() == {"status": "ok"}
        response = client.get("/api/v1/health/ready")
        assert response.status_code == 503
        assert response.json() == {"status": "unavailable"}
