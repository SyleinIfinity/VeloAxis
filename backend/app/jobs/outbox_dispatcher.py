"""Claim one pending message at a time. Do not redeliver an ambiguous send."""

from datetime import UTC, datetime

from sqlalchemy import or_, select, update
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.modules.notifications.models import EmailAttempt, EmailOutbox
from app.modules.notifications.service import dispatch_outbox_entry
from app.modules.vouchers.issuance import activate_due_releases


def dispatch_pending_batch(db: Session, settings: Settings, *, limit: int = 20) -> int:
    now = datetime.now(UTC)
    activate_due_releases(db, settings.app_env, moment=now, limit=limit)
    db.commit()
    lost = list(
        db.scalars(
            select(EmailOutbox)
            .where(
                EmailOutbox.environment == settings.app_env,
                EmailOutbox.status == "SENDING",
                EmailOutbox.lease_until <= now,
            )
            .limit(limit)
            .with_for_update(skip_locked=True)
        )
    )
    for entry in lost:
        entry.status = "OUTCOME_UNKNOWN"
        entry.last_error_code = "LEASE_EXPIRED"
        entry.lease_token = entry.lease_until = None
        entry.updated_at = now
        db.execute(
            update(EmailAttempt)
            .where(
                EmailAttempt.outbox_id == entry.id, EmailAttempt.status == "REQUESTED"
            )
            .values(status="UNKNOWN", finished_at=now, error_code="LEASE_EXPIRED")
        )
    db.commit()
    accepted = 0
    for _ in range(limit):
        now = datetime.now(UTC)
        entry = db.scalar(
            select(EmailOutbox)
            .where(
                EmailOutbox.environment == settings.app_env,
                EmailOutbox.status == "PENDING",
                EmailOutbox.next_attempt_at <= now,
                or_(EmailOutbox.lease_until.is_(None), EmailOutbox.lease_until <= now),
            )
            .order_by(EmailOutbox.next_attempt_at, EmailOutbox.id)
            .limit(1)
            .with_for_update(skip_locked=True)
        )
        if not entry:
            db.rollback()
            break
        accepted += int(dispatch_outbox_entry(db, settings, entry))
    return accepted
