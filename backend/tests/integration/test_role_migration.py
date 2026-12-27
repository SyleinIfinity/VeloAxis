from pathlib import Path

import pytest
from alembic.config import Config
from sqlalchemy import text
from sqlalchemy.engine import make_url

from alembic import command
from app.db.session import database_engine


def test_role_migration_preserves_admin_and_refuses_lossy_staff_downgrade(
    test_database_url, monkeypatch
):
    dsn = test_database_url.get_secret_value()
    url = make_url(dsn)
    assert url.host in {"localhost", "127.0.0.1"} and (url.database or "").endswith(
        "_test"
    )
    monkeypatch.setenv("DATABASE_URL", dsn)
    config = Config(str(Path(__file__).resolve().parents[2] / "alembic.ini"))
    command.upgrade(config, "head")
    engine = database_engine(dsn, migration=True)
    with engine.begin() as conn:
        conn.execute(text("TRUNCATE users CASCADE"))
        conn.execute(
            text(
                "INSERT INTO users(username,admin) VALUES ('legacy-admin',true),('legacy-customer',false)"
            )
        )
    command.downgrade(config, "0007")
    with engine.connect() as conn:
        assert (
            conn.scalar(text("SELECT admin FROM users WHERE username='legacy-admin'"))
            is True
        )
    command.upgrade(config, "head")
    with engine.begin() as conn:
        assert (
            conn.scalar(text("SELECT role FROM users WHERE username='legacy-admin'"))
            == "ADMIN"
        )
        assert (
            conn.scalar(text("SELECT role FROM users WHERE username='legacy-customer'"))
            == "CUSTOMER"
        )
        conn.execute(
            text("INSERT INTO users(username,role) VALUES ('test-staff','STAFF')")
        )
    with pytest.raises(Exception, match="Reassign STAFF"):
        command.downgrade(config, "0007")
    with engine.begin() as conn:
        assert conn.scalar(text("SELECT version_num FROM alembic_version")) == "0008"
        assert (
            conn.scalar(text("SELECT role FROM users WHERE username='test-staff'"))
            == "STAFF"
        )
        conn.execute(text("DELETE FROM users WHERE username='test-staff'"))
    engine.dispose()
