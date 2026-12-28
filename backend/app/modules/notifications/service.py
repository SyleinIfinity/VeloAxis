"""Email outbox (D03) & delivery attempts (D04) backed by Cloud Mailtrap Function."""

from __future__ import annotations

from datetime import UTC, datetime, timedelta
from typing import Any
from uuid import UUID, uuid4

from sqlalchemy import func, select, update
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.integrations.mail import client as mail_client
from app.modules.notifications.models import EmailAttempt, EmailOutbox

_EVENT_CONTRACT_MAP = {
    "STAFF_INVITED": "STAFF_INVITATION",
}


def _sanitize_value(value: Any) -> Any:
    if isinstance(value, bool):
        return None
    if isinstance(value, (str, int)):
        return value
    if isinstance(value, list):
        cleaned = []
        for item in value:
            if isinstance(item, dict):
                sub = {
                    k: v
                    for k, v in item.items()
                    if isinstance(k, str)
                    and not isinstance(v, bool)
                    and isinstance(v, (str, int))
                }
                if sub:
                    cleaned.append(sub)
        return cleaned
    return None


def build_send_mail_command(outbox: EmailOutbox) -> tuple[str, dict[str, Any]]:
    """Map internal D03 outbox record into SendMail v1 contract event & template_data."""
    contract_event = _EVENT_CONTRACT_MAP.get(outbox.event_type, outbox.event_type)
    raw = dict(outbox.payload or {})
    data: dict[str, Any] = {}
    for k, v in raw.items():
        sanitized = _sanitize_value(v)
        if sanitized is not None:
            data[k] = sanitized

    if contract_event == "STAFF_INVITATION":
        if "invite_url" not in data and "activation_url" in data:
            data["invite_url"] = data["activation_url"]
        if "user_code" not in data and "employee_code" in data:
            data["user_code"] = data["employee_code"]
        if "expires_minutes" not in data and isinstance(data.get("expires_hours"), int):
            data["expires_minutes"] = data["expires_hours"] * 60
    elif contract_event == "VOUCHER_GRANTED":
        if "release_name" not in data and "title" in data:
            data["release_name"] = data["title"]

    return contract_event, data


def enqueue_email(
    db: Session,
    *,
    settings: Settings | None = None,
    environment: str | None = None,
    event_type: str,
    dedup_key: str,
    recipient: str,
    payload: dict[str, Any],
    order_id: UUID | None = None,
    customer_challenge_id: UUID | None = None,
    invitation_id: UUID | None = None,
    voucher_id: UUID | None = None,
    internal_challenge_id: UUID | None = None,
    next_attempt_at: datetime | None = None,
) -> EmailOutbox:
    existing = db.scalars(
        select(EmailOutbox).where(EmailOutbox.dedup_key == dedup_key)
    ).first()
    if existing is not None:
        return existing

    resolved_env = (
        environment
        if environment is not None
        else (
            settings.app_env
            if settings is not None
            else db.info.get("environment", "dev")
        )
    )
    outbox = EmailOutbox(
        order_id=order_id,
        customer_challenge_id=customer_challenge_id,
        invitation_id=invitation_id,
        voucher_id=voucher_id,
        internal_challenge_id=internal_challenge_id,
        event_type=event_type,
        dedup_key=dedup_key,
        recipient=recipient,
        payload=payload,
        environment=resolved_env,
        mail_mode="SANDBOX" if resolved_env == "test" else "LIVE",
        status="PENDING",
        next_attempt_at=next_attempt_at or datetime.now(UTC),
    )
    db.add(outbox)
    db.flush()
    return outbox


def cancel_pending_invitation_emails(
    db: Session,
    invitation_ids: list[UUID],
    *,
    now: datetime | None = None,
) -> None:
    if not invitation_ids:
        return
    stamp = now or datetime.now(UTC)
    db.execute(
        update(EmailOutbox)
        .where(
            EmailOutbox.invitation_id.in_(invitation_ids),
            EmailOutbox.status == "PENDING",
        )
        .values(status="CANCELLED", updated_at=stamp)
    )


def dispatch_outbox_entry(
    db: Session,
    settings: Settings,
    outbox: EmailOutbox,
) -> bool:
    now = datetime.now(UTC)
    # Claim one row per call. Commit before HTTP, never retry an unknown result.
    entry_id = outbox.id
    current = db.get(
        EmailOutbox, entry_id, with_for_update=True, populate_existing=True
    )
    if (
        not current
        or current.environment != settings.app_env
        or current.status != "PENDING"
        or current.next_attempt_at > now
        or (current.lease_until and current.lease_until > now)
    ):
        db.rollback()
        return False
    outbox = current
    token = uuid4().hex
    outbox.lease_token = token
    outbox.lease_until = now + timedelta(minutes=2)
    next_no = (
        db.scalar(
            select(func.coalesce(func.max(EmailAttempt.attempt_no), 0)).where(
                EmailAttempt.outbox_id == outbox.id
            )
        )
        or 0
    ) + 1
    outbox.status = "SENDING"
    outbox.attempt_count += 1
    outbox.updated_at = now
    attempt = EmailAttempt(
        outbox_id=outbox.id,
        attempt_no=next_no,
        status="REQUESTED",
        started_at=now,
    )
    db.add(attempt)
    db.flush()

    contract_event, template_data = build_send_mail_command(outbox)
    recipient = outbox.recipient
    db.commit()
    accepted = mail_client.send_mail(
        settings,
        recipient=recipient,
        event=contract_event,
        outbox_id=str(entry_id),
        data=template_data,
    )
    finished = datetime.now(UTC)
    outbox = db.get(EmailOutbox, entry_id, with_for_update=True, populate_existing=True)
    if not outbox or outbox.lease_token != token or outbox.status != "SENDING":
        db.rollback()
        return False
    outbox.lease_token = None
    outbox.lease_until = None
    attempt.finished_at = finished
    if accepted:
        attempt.status = "ACCEPTED"
        outbox.status = "PROVIDER_ACCEPTED"
        outbox.accepted_at = finished
        outbox.last_error_code = None
    else:
        attempt.status = "UNKNOWN"
        attempt.error_code = "PROVIDER_UNCONFIRMED"
        outbox.status = "OUTCOME_UNKNOWN"
        outbox.last_error_code = "PROVIDER_UNCONFIRMED"
    outbox.updated_at = finished
    db.commit()
    return accepted
