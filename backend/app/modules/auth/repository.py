"""Auth repositories strictly separated between Customer (A02–A04) and Internal (G04–G05)."""

from __future__ import annotations

from datetime import UTC, datetime
from typing import Any
from uuid import UUID

from sqlalchemy import delete, func, select, update
from sqlalchemy.orm import Session

from app.core.security import generate_token, hash_token
from app.modules.auth.models import (
    CustomerChallenge,
    CustomerSession,
    InternalChallenge,
    InternalSession,
    SocialIdentity,
)
from app.modules.users.models import Customer, InternalAccount


# ---------------------------------------------------------------------------
# A03 · Customer Sessions
# ---------------------------------------------------------------------------
def create_customer_session(
    db: Session,
    *,
    token_hash: str,
    customer_id: UUID,
    expires: datetime,
    csrf_token_hash: str | None = None,
) -> CustomerSession:
    now = datetime.now(UTC)
    session = CustomerSession(
        customer_id=customer_id,
        token_hash=token_hash,
        csrf_token_hash=csrf_token_hash or hash_token(generate_token(24)),
        expires_at=expires,
        last_used_at=now,
        created_at=now,
    )
    db.add(session)
    db.flush()
    return session


def get_active_customer_session(
    db: Session, token_hash: str, *, lock: bool = False
) -> CustomerSession | None:
    now = datetime.now(UTC)
    stmt = select(CustomerSession).where(
        CustomerSession.token_hash == token_hash,
        CustomerSession.revoked_at.is_(None),
        CustomerSession.expires_at > now,
    )
    if lock:
        stmt = stmt.with_for_update().execution_options(populate_existing=True)
    return db.scalars(stmt).first()


def revoke_customer_session(db: Session, token_hash: str) -> int:
    now = datetime.now(UTC)
    result = db.execute(
        update(CustomerSession)
        .where(
            CustomerSession.token_hash == token_hash,
            CustomerSession.revoked_at.is_(None),
        )
        .values(revoked_at=now)
    )
    return int(result.rowcount or 0)


def revoke_customer_sessions(
    db: Session, customer_id: UUID, keep: str | None = None
) -> None:
    now = datetime.now(UTC)
    stmt = (
        update(CustomerSession)
        .where(
            CustomerSession.customer_id == customer_id,
            CustomerSession.revoked_at.is_(None),
        )
        .values(revoked_at=now)
    )
    if keep is not None:
        stmt = stmt.where(CustomerSession.token_hash != keep)
    db.execute(stmt)


# ---------------------------------------------------------------------------
# A04 · Customer Challenges
# ---------------------------------------------------------------------------
def create_customer_challenge(
    db: Session,
    *,
    kind: str,
    token_hash: str,
    expires: datetime,
    customer_id: UUID | None = None,
    target_email: str | None = None,
    context: dict[str, Any] | None = None,
) -> CustomerChallenge:
    challenge = CustomerChallenge(
        customer_id=customer_id,
        kind=kind,
        target_email=target_email,
        token_hash=token_hash,
        expires_at=expires,
        context=context,
        failed_attempts=0,
    )
    db.add(challenge)
    db.flush()
    return challenge


def consume_customer_challenge(
    db: Session,
    *,
    kind: str,
    token_hash: str,
) -> CustomerChallenge | None:
    now = datetime.now(UTC)
    stmt = (
        update(CustomerChallenge)
        .where(
            CustomerChallenge.kind == kind,
            CustomerChallenge.token_hash == token_hash,
            CustomerChallenge.consumed_at.is_(None),
            CustomerChallenge.revoked_at.is_(None),
            CustomerChallenge.expires_at > now,
        )
        .values(consumed_at=now)
        .returning(CustomerChallenge)
    )
    return db.scalars(stmt).first()


def customer_email_challenges(
    db: Session, kind: str, email: str, since: datetime
) -> list[CustomerChallenge]:
    return list(
        db.scalars(
            select(CustomerChallenge)
            .where(
                CustomerChallenge.kind == kind,
                CustomerChallenge.target_email == email,
                CustomerChallenge.expires_at > since,
            )
            .order_by(CustomerChallenge.expires_at.desc())
            .with_for_update()
        )
    )


def customer_challenge_owner(db: Session, kind: str, token_hash: str) -> UUID | None:
    return db.scalar(
        select(CustomerChallenge.customer_id).where(
            CustomerChallenge.kind == kind,
            CustomerChallenge.token_hash == token_hash,
            CustomerChallenge.consumed_at.is_(None),
            CustomerChallenge.revoked_at.is_(None),
            CustomerChallenge.expires_at > datetime.now(UTC),
        )
    )


def customer_token_exists(db: Session, token_hash: str) -> bool:
    return (
        db.scalar(
            select(CustomerChallenge.id).where(
                CustomerChallenge.token_hash == token_hash
            )
        )
        is not None
    )


def cancel_customer_password_challenges(db: Session, customer_id: UUID) -> None:
    db.execute(
        update(CustomerChallenge)
        .where(
            CustomerChallenge.customer_id == customer_id,
            CustomerChallenge.consumed_at.is_(None),
            CustomerChallenge.revoked_at.is_(None),
            CustomerChallenge.kind.in_(
                ["PASSWORD_RESET", "PASSWORD_CHANGE", "EMAIL_VERIFY"]
            ),
        )
        .values(revoked_at=datetime.now(UTC))
    )


# ---------------------------------------------------------------------------
# A02 · Social Identities (strictly customer accounts)
# ---------------------------------------------------------------------------
def get_social_identity(
    db: Session, *, provider: str, subject: str
) -> SocialIdentity | None:
    stmt = select(SocialIdentity).where(
        SocialIdentity.provider == provider.upper(),
        SocialIdentity.provider_user_id == subject,
    )
    return db.scalars(stmt).first()


def create_social_identity(
    db: Session,
    *,
    customer_id: UUID,
    provider: str,
    subject: str,
    provider_email: str | None = None,
    provider_email_verified: bool | None = None,
) -> SocialIdentity:
    now = datetime.now(UTC)
    identity = SocialIdentity(
        customer_id=customer_id,
        provider=provider.upper(),
        provider_user_id=subject,
        provider_email=provider_email,
        provider_email_verified=provider_email_verified,
        last_used_at=now,
    )
    db.add(identity)
    db.flush()
    return identity


def providers_for(db: Session, customer_id: UUID) -> list[str]:
    return [
        p.lower()
        for p in db.scalars(
            select(SocialIdentity.provider)
            .where(SocialIdentity.customer_id == customer_id)
            .order_by(SocialIdentity.provider)
        )
    ]


def unlink_provider(db: Session, customer_id: UUID, provider: str) -> None:
    db.execute(
        delete(SocialIdentity).where(
            SocialIdentity.customer_id == customer_id,
            SocialIdentity.provider == provider.upper(),
        )
    )


def lock_customer(db: Session, customer_id: UUID) -> Customer | None:
    return db.scalar(
        select(Customer)
        .where(Customer.id == customer_id)
        .with_for_update()
        .execution_options(populate_existing=True)
    )


# ---------------------------------------------------------------------------
# G04 · Internal Sessions & G05 · Internal Challenges
# ---------------------------------------------------------------------------
def lock_internal_account(db: Session, account_id: UUID) -> InternalAccount | None:
    return db.scalar(
        select(InternalAccount)
        .where(InternalAccount.id == account_id)
        .with_for_update()
        .execution_options(populate_existing=True)
    )


def create_internal_session(
    db: Session,
    *,
    token_hash: str,
    internal_account_id: UUID,
    expires: datetime,
    csrf_token_hash: str | None = None,
) -> InternalSession:
    now = datetime.now(UTC)
    session = InternalSession(
        internal_account_id=internal_account_id,
        token_hash=token_hash,
        csrf_token_hash=csrf_token_hash or hash_token(generate_token(24)),
        expires_at=expires,
        last_used_at=now,
        created_at=now,
    )
    db.add(session)
    db.flush()
    return session


def get_active_internal_session(db: Session, token_hash: str) -> InternalSession | None:
    now = datetime.now(UTC)
    stmt = select(InternalSession).where(
        InternalSession.token_hash == token_hash,
        InternalSession.revoked_at.is_(None),
        InternalSession.expires_at > now,
    )
    return db.scalars(stmt).first()


def revoke_internal_session(db: Session, token_hash: str) -> int:
    now = datetime.now(UTC)
    result = db.execute(
        update(InternalSession)
        .where(
            InternalSession.token_hash == token_hash,
            InternalSession.revoked_at.is_(None),
        )
        .values(revoked_at=now)
    )
    return int(result.rowcount or 0)


def revoke_internal_sessions(
    db: Session, internal_account_id: UUID, keep: str | None = None
) -> None:
    now = datetime.now(UTC)
    stmt = (
        update(InternalSession)
        .where(
            InternalSession.internal_account_id == internal_account_id,
            InternalSession.revoked_at.is_(None),
        )
        .values(revoked_at=now)
    )
    if keep is not None:
        stmt = stmt.where(InternalSession.token_hash != keep)
    db.execute(stmt)


def create_internal_challenge(
    db: Session,
    *,
    internal_account_id: UUID,
    kind: str,
    token_hash: str,
    expires: datetime,
    target_email: str | None = None,
    context: dict[str, Any] | None = None,
) -> InternalChallenge:
    challenge = InternalChallenge(
        internal_account_id=internal_account_id,
        kind=kind,
        target_email=target_email,
        token_hash=token_hash,
        expires_at=expires,
        context=context,
        failed_attempts=0,
    )
    db.add(challenge)
    db.flush()
    return challenge


def consume_internal_challenge(
    db: Session,
    *,
    kind: str,
    token_hash: str,
) -> InternalChallenge | None:
    now = datetime.now(UTC)
    stmt = (
        update(InternalChallenge)
        .where(
            InternalChallenge.kind == kind,
            InternalChallenge.token_hash == token_hash,
            InternalChallenge.consumed_at.is_(None),
            InternalChallenge.revoked_at.is_(None),
            InternalChallenge.expires_at > now,
        )
        .values(consumed_at=now)
        .returning(InternalChallenge)
    )
    return db.scalars(stmt).first()


def internal_email_challenges(
    db: Session, kind: str, email: str, since: datetime
) -> list[InternalChallenge]:
    return list(
        db.scalars(
            select(InternalChallenge)
            .where(
                InternalChallenge.kind == kind,
                InternalChallenge.target_email == email,
                InternalChallenge.expires_at > since,
            )
            .order_by(InternalChallenge.expires_at.desc())
            .with_for_update()
        )
    )


def internal_challenge_owner(db: Session, kind: str, token_hash: str) -> UUID | None:
    return db.scalar(
        select(InternalChallenge.internal_account_id).where(
            InternalChallenge.kind == kind,
            InternalChallenge.token_hash == token_hash,
            InternalChallenge.consumed_at.is_(None),
            InternalChallenge.revoked_at.is_(None),
            InternalChallenge.expires_at > datetime.now(UTC),
        )
    )


def revoke_internal_challenges(db: Session, internal_account_id: UUID) -> None:
    db.execute(
        update(InternalChallenge)
        .where(
            InternalChallenge.internal_account_id == internal_account_id,
            InternalChallenge.consumed_at.is_(None),
            InternalChallenge.revoked_at.is_(None),
        )
        .values(revoked_at=datetime.now(UTC))
    )


def lock_email(db: Session, group_scope: str, kind: str, email: str) -> None:
    db.execute(
        select(
            func.pg_advisory_xact_lock(
                func.hashtextextended(f"{group_scope}:{kind}:{email}", 0)
            )
        )
    )
