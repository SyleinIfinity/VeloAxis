from collections.abc import Iterator

from fastapi import HTTPException, Request, status
from sqlalchemy import Engine, create_engine
from sqlalchemy.engine import URL, make_url
from sqlalchemy.exc import ArgumentError
from sqlalchemy.orm import Session
from sqlalchemy.pool import NullPool

from app.db import registry  # noqa: F401  # Register all FK targets even in workers and isolated tests.


def postgres_url(value: str) -> URL:
    try:
        url = make_url(value)
    except (ArgumentError, ValueError):
        raise ValueError("DATABASE_URL is not a valid PostgreSQL URL") from None
    if url.drivername not in {"postgresql", "postgresql+psycopg"}:
        raise ValueError("DATABASE_URL must use PostgreSQL with psycopg")
    return url.set(drivername="postgresql+psycopg")


def database_engine(value: str, *, migration: bool = False) -> Engine:
    options = (
        {"poolclass": NullPool}
        if migration
        else {
            "pool_size": 2,
            "max_overflow": 2,
            "pool_timeout": 3,
            "pool_pre_ping": True,
        }
    )
    return create_engine(
        postgres_url(value), connect_args={"connect_timeout": 3}, **options
    )


def get_db(request: Request) -> Iterator[Session]:
    session_factory = getattr(request.app.state, "database_session", None)
    if session_factory is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Cơ sở dữ liệu hiện không khả dụng.",
        )
    db: Session = session_factory()
    try:
        yield db
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()
