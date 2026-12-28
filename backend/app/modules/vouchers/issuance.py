"""Scheduled issuance. Caller locks the release and owns commit/rollback."""

from datetime import UTC, datetime
from uuid import UUID, uuid4

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.modules.notifications import service as notifications
from app.modules.users.models import Customer
from app.modules.vouchers import repository as repo
from app.modules.vouchers.models import (
    CustomerVoucher,
    VoucherRecipient,
    VoucherRelease,
)


def issue_selected(
    db: Session, release: VoucherRelease, environment: str, moment: datetime
) -> dict[str, int]:
    from app.modules.vouchers.service import allocate_unique_voucher_code

    counts = {"granted": 0, "skipped": 0}
    if (
        release.status not in {"SCHEDULED", "ACTIVE"}
        or not release.starts_at <= moment < release.ends_at
    ):
        return counts
    selected = list(
        db.scalars(
            select(VoucherRecipient)
            .where(
                VoucherRecipient.release_id == release.id,
                VoucherRecipient.status == "SELECTED",
            )
            .order_by(VoucherRecipient.customer_id)
            .with_for_update()
        )
    )
    eligible = None
    if release.audience_filter:
        from app.modules.vouchers.schemas import AudienceInput

        filters = AudienceInput.model_validate(release.audience_filter).model_dump()
        eligible = {row["id"] for row in repo.audience(db, filters)}
    for recipient in selected:
        customer = db.scalar(
            select(Customer)
            .where(Customer.id == recipient.customer_id)
            .with_for_update()
            .execution_options(populate_existing=True)
        )
        reason = None
        if customer is None or customer.status != "ACTIVE":
            reason = "CUSTOMER_INACTIVE"
        elif customer.email_verified_at is None or not customer.email:
            reason = "EMAIL_NOT_VERIFIED"
        elif eligible is not None and customer.id not in eligible:
            reason = "AUDIENCE_CHANGED"
        elif repo.owned(db, release.id, recipient.customer_id):
            reason = "ALREADY_GRANTED"
        elif release.issued_count >= release.quota:
            reason = "OUT_OF_QUOTA"
        if reason:
            recipient.status, recipient.reason = "SKIPPED", reason
            counts["skipped"] += 1
            continue
        assert customer is not None and customer.email
        voucher = CustomerVoucher(
            id=uuid4(),
            voucher_code=allocate_unique_voucher_code(db),
            release_id=release.id,
            customer_id=customer.id,
            issued_at=moment,
            expires_at=release.ends_at,
            status="AVAILABLE",
        )
        db.add(voucher)
        db.flush()
        notifications.enqueue_email(
            db,
            environment=environment,
            voucher_id=voucher.id,
            event_type="VOUCHER_GRANTED",
            dedup_key=f"voucher-granted:{voucher.id}",
            recipient=customer.email,
            payload={
                "voucher_id": str(voucher.id),
                "voucher_code": voucher.voucher_code,
                "release_id": str(release.id),
                "release_name": release.title,
                "customer_name": customer.full_name or customer.username,
                "expires_at": release.ends_at.isoformat(),
            },
            next_attempt_at=moment,
        )
        recipient.status, recipient.reason = "GRANTED", None
        release.issued_count += 1
        counts["granted"] += 1
    db.flush()
    return counts


def activate_due_releases(
    db: Session, environment: str, *, moment: datetime | None = None, limit: int = 20
) -> int:
    """Worker transaction; repeated/concurrent runs never issue a second voucher."""
    stamp = moment or datetime.now(UTC)
    rows = list(
        db.scalars(
            select(VoucherRelease)
            .where(
                VoucherRelease.status == "SCHEDULED", VoucherRelease.starts_at <= stamp
            )
            .order_by(VoucherRelease.starts_at, VoucherRelease.id)
            .limit(limit)
            .with_for_update(skip_locked=True)
            .execution_options(populate_existing=True)
        )
    )
    for release in rows:
        if release.ends_at <= stamp:
            release.status = "ENDED"
            for recipient in db.scalars(
                select(VoucherRecipient).where(
                    VoucherRecipient.release_id == release.id,
                    VoucherRecipient.status == "SELECTED",
                )
            ):
                recipient.status, recipient.reason = "SKIPPED", "RELEASE_ENDED"
        else:
            if release.channel == "TARGETED":
                issue_selected(db, release, environment, stamp)
            release.status = "ACTIVE"
        release.version += 1
        release.updated_at = stamp
    db.flush()
    return len(rows)


def delivery_is_valid(
    db: Session, voucher_id: UUID, recipient: str, *, moment: datetime | None = None
) -> bool:
    """Read-only guard for notifications, including the final pre-send check."""
    stamp = moment or datetime.now(UTC)
    row = db.execute(
        select(CustomerVoucher, VoucherRelease, Customer)
        .join(VoucherRelease, VoucherRelease.id == CustomerVoucher.release_id)
        .join(Customer, Customer.id == CustomerVoucher.customer_id)
        .where(CustomerVoucher.id == voucher_id)
        .execution_options(populate_existing=True)
    ).one_or_none()
    if row is None:
        return False
    voucher, release, customer = row
    return bool(
        customer.status == "ACTIVE"
        and customer.email_verified_at
        and customer.email == recipient
        and release.status in {"ACTIVE", "SCHEDULED", "PAUSED"}
        and release.starts_at <= stamp < release.ends_at
        and voucher.expires_at > stamp
        and voucher.status == "AVAILABLE"
    )
