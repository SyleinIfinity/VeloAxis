from datetime import UTC, datetime
from typing import Any
from uuid import UUID

from sqlalchemy import delete, select, update
from sqlalchemy.orm import Session

from app.modules.auth.models import AuthChallenge, AuthSession, SocialIdentity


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
