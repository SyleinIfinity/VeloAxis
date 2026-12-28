"""Shared destination checks for local fixtures and CI. No .env fallback."""

import os
from pathlib import Path

from alembic.config import Config

from alembic import command
from app.db.session import postgres_url

BACKEND = Path(__file__).resolve().parents[1]


def local_dsn(value: str, expected: str) -> str:
    try:
        url = postgres_url(value)
    except ValueError:
        raise RuntimeError(f"Set an isolated PostgreSQL URL for {expected}") from None
    # libpq connection parameters can override host or database in the URL.
    if (
        url.host not in {"127.0.0.1", "localhost", "::1"}
        or url.database != expected
        or url.query
        or "?" in value
        or "#" in value
        or os.getenv("PGHOSTADDR")
        or os.getenv("PGSERVICE")
    ):
        raise RuntimeError(f"Expected loopback/{expected} without connection overrides")
    return value


def isolated_dsn(variable: str = "TEST_DATABASE_URL") -> str:
    names = {
        "TEST_DATABASE_URL": "veloaxis_test",
        "ACCOUNT_E2E_DATABASE_URL": "veloaxis_account03_e2e_test",
        "VOUCHERS_E2E_DATABASE_URL": "veloaxis_vouchers04_e2e_test",
    }
    return local_dsn(os.getenv(variable, ""), names[variable])


def migrate_test_db(variable: str = "TEST_DATABASE_URL") -> None:
    config = Config(str(BACKEND / "alembic.ini"))
    config.attributes["isolated_dsn"] = isolated_dsn(variable)
    command.upgrade(config, "head")


if __name__ == "__main__":
    migrate_test_db()
