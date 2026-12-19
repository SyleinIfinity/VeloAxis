from fastapi.testclient import TestClient
from pydantic import SecretStr

from app.core.config import Settings
from app.main import create_app


def test_ready_with_isolated_postgres(test_database_url: SecretStr) -> None:
    with TestClient(
        create_app(Settings(_env_file=None, database_url=test_database_url))
    ) as client:
        assert client.get("/api/v1/health/ready").json() == {"status": "ok"}
