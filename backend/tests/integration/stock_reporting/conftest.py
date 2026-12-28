from collections.abc import Iterator

import pytest
from fastapi.testclient import TestClient
from pydantic import SecretStr
from sqlalchemy import Engine, select
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.db.session import database_engine, get_db
from app.main import create_app
from app.modules.auth.dependencies import get_current_internal
from app.modules.users.models import InternalAccount


@pytest.fixture(scope="module")
def engine(test_database_url: SecretStr) -> Iterator[Engine]:
    db_engine = database_engine(test_database_url.get_secret_value(), migration=True)
    try:
        yield db_engine
    finally:
        db_engine.dispose()


@pytest.fixture
def db(engine: Engine) -> Iterator[Session]:
    # The HTTP layer can commit its savepoint without changing the next test's data.
    with engine.connect() as connection:
        outer = connection.begin()
        try:
            with Session(
                connection,
                join_transaction_mode="create_savepoint",
                expire_on_commit=False,
                info={"environment": "test"},
            ) as session:
                yield session
        finally:
            outer.rollback()


@pytest.fixture
def admin(db: Session) -> InternalAccount:
    actor = db.scalar(
        select(InternalAccount).where(
            InternalAccount.role_code == "ADMIN", InternalAccount.status == "ACTIVE"
        )
    )
    assert actor is not None
    return actor


@pytest.fixture
def staff(db: Session) -> InternalAccount:
    actor = db.scalar(
        select(InternalAccount).where(
            InternalAccount.role_code == "STAFF", InternalAccount.status == "ACTIVE"
        )
    )
    assert actor is not None
    return actor


@pytest.fixture
def client(db: Session, admin: InternalAccount) -> Iterator[TestClient]:
    app = create_app(Settings(_env_file=None, app_env="test", database_url=None))
    app.dependency_overrides[get_db] = lambda: db
    app.dependency_overrides[get_current_internal] = lambda: admin
    with TestClient(app, headers={"X-Requested-With": "VeloAxis"}) as http:
        yield http
