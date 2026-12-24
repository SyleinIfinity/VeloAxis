from datetime import UTC, datetime
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.modules.auth.models import AuthChallenge
from app.modules.users.models import User


def get_user_by_id(db: Session, user_id: UUID) -> User | None:
    return db.get(User, user_id)


def get_user_by_username(db: Session, username: str) -> User | None:
    normalized = username.strip().lower()
    stmt = select(User).where(func.lower(User.username) == normalized)
    return db.scalars(stmt).first()


def get_user_by_email(db: Session, email: str) -> User | None:
    normalized = email.strip().lower()
    stmt = select(User).where(func.lower(User.email) == normalized)
    return db.scalars(stmt).first()


def create_user(
    db: Session,
    *,
    username: str,
    password_hash: str | None,
    full_name: str | None,
    email: str | None,
    phone: str = "",
    admin: bool = False,
    verified: bool = False,
) -> User:
    user = User(
        username=username,
        password=password_hash,
        name=full_name,
        email=email,
        phone=phone,
        admin=admin,
        verified=verified if email else False,
    )
    db.add(user)
    db.flush()
    return user


def is_user_suspended(db: Session, user_id: UUID) -> bool:
    now = datetime.now(UTC)
    stmt = select(AuthChallenge.id).where(
        AuthChallenge.user_id == user_id,
        AuthChallenge.kind == "ACCOUNT_SUSPENDED",
        AuthChallenge.used_at.is_(None),
        AuthChallenge.expires > now,
    )
    return db.scalars(stmt).first() is not None
