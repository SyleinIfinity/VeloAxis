from datetime import UTC, datetime
from typing import Any
from uuid import UUID

from sqlalchemy import delete, func, select, update
from sqlalchemy.orm import Session

from app.modules.auth.models import AuthChallenge, AuthSession, SocialIdentity
from app.modules.users.models import User


def create_session(
    db: Session,
    *,
    token_hash: str,
    owner_id: UUID,
    expires: datetime,
) -> AuthSession:
    session = AuthSession(token=token_hash, owner=owner_id, expires=expires)
    db.add(session)
    db.flush()
    return session


def get_active_session(db: Session, token_hash: str) -> AuthSession | None:
    now = datetime.now(UTC)
    stmt = select(AuthSession).where(
        AuthSession.token == token_hash,
        AuthSession.expires > now,
    )
    return db.scalars(stmt).first()


def delete_session(db: Session, token_hash: str) -> int:
    result = db.execute(delete(AuthSession).where(AuthSession.token == token_hash))
    return int(result.rowcount or 0)


def create_challenge(
    db: Session,
    *,
    kind: str,
    token_hash: str,
    expires: datetime,
    user_id: UUID | None = None,
    context: dict[str, Any] | None = None,
) -> AuthChallenge:
    challenge = AuthChallenge(
        user_id=user_id,
        kind=kind,
        token_hash=token_hash,
        expires=expires,
        context=context,
    )
    db.add(challenge)
    db.flush()
    return challenge


def consume_challenge(
    db: Session,
    *,
    kind: str,
    token_hash: str,
) -> AuthChallenge | None:
    now = datetime.now(UTC)
    stmt = (
        update(AuthChallenge)
        .where(
            AuthChallenge.kind == kind,
            AuthChallenge.token_hash == token_hash,
            AuthChallenge.used_at.is_(None),
            AuthChallenge.expires > now,
        )
        .values(used_at=now)
        .returning(AuthChallenge)
    )
    return db.scalars(stmt).first()


def get_social_identity(
    db: Session,
    *,
    provider: str,
    subject: str,
) -> SocialIdentity | None:
    stmt = select(SocialIdentity).where(
        SocialIdentity.provider == provider,
        SocialIdentity.subject == subject,
    )
    return db.scalars(stmt).first()


def create_social_identity(
    db: Session,
    *,
    user_id: UUID,
    provider: str,
    subject: str,
) -> SocialIdentity:
    identity = SocialIdentity(user_id=user_id, provider=provider, subject=subject)
    db.add(identity)
    db.flush()
    return identity


def providers_for(db: Session, user_id: UUID) -> list[str]:
    return list(
        db.scalars(
            select(SocialIdentity.provider)
            .where(SocialIdentity.user_id == user_id)
            .order_by(SocialIdentity.provider)
        )
    )


def unlink_provider(db: Session, user_id: UUID, provider: str) -> None:
    db.execute(
        delete(SocialIdentity).where(
            SocialIdentity.user_id == user_id, SocialIdentity.provider == provider
        )
    )


def lock_user(db: Session, user_id: UUID) -> User | None:
    return db.scalar(
        select(User)
        .where(User.id == user_id)
        .with_for_update()
        .execution_options(populate_existing=True)
    )


def revoke_sessions(db: Session, owner: UUID, keep: str | None = None) -> None:
    stmt = delete(AuthSession).where(AuthSession.owner == owner)
    if keep is not None:
        stmt = stmt.where(AuthSession.token != keep)
    db.execute(stmt)


def lock_email(db: Session, kind: str, email: str) -> None:
    # Registration has no user row yet. Serialize generation across API workers.
    db.execute(
        select(func.pg_advisory_xact_lock(func.hashtextextended(f"{kind}:{email}", 0)))
    )


def email_challenges(
    db: Session, kind: str, email: str, since: datetime
) -> list[AuthChallenge]:
    return list(
        db.scalars(
            select(AuthChallenge)
            .where(
                AuthChallenge.kind == kind,
                AuthChallenge.context["email"].astext == email,
                AuthChallenge.expires > since,
            )
            .order_by(AuthChallenge.expires.desc())
            .with_for_update()
        )
    )


def challenge_owner(db: Session, kind: str, token_hash: str) -> UUID | None:
    return db.scalar(
        select(AuthChallenge.user_id).where(
            AuthChallenge.kind == kind,
            AuthChallenge.token_hash == token_hash,
            AuthChallenge.used_at.is_(None),
            AuthChallenge.expires > datetime.now(UTC),
        )
    )


def token_exists(db: Session, token_hash: str) -> bool:
    return (
        db.scalar(
            select(AuthChallenge.id).where(AuthChallenge.token_hash == token_hash)
        )
        is not None
    )


def cancel_password_challenges(db: Session, owner: UUID) -> None:
    db.execute(
        update(AuthChallenge)
        .where(
            AuthChallenge.user_id == owner,
            AuthChallenge.used_at.is_(None),
            AuthChallenge.kind.in_(
                ["PASSWORD_RESET", "PASSWORD_CHANGE_OTP", "EMAIL_VERIFY"]
            ),
        )
        .values(used_at=datetime.now(UTC))
    )
