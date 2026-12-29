"""Domain E (E01–E05) Voucher business rules & atomic redemption helpers (PR #27 + ERD v7).

Lock order for checkout callers: order -> release -> customer_voucher -> redemption.
Never call a payment/mail provider while these locks or transactions are held.
"""

from __future__ import annotations

import hashlib
from dataclasses import dataclass
from datetime import UTC, datetime
from typing import Any, NoReturn
from uuid import UUID

from fastapi import HTTPException
from pydantic import ValidationError
from sqlalchemy import func, or_, select, text
from sqlalchemy.orm import Session

from app.core.codes import (
    generate_voucher_code,
    next_program_code,
    next_release_code,
)
from app.modules.audit.models import record_audit
from app.modules.notifications import service as notif_service
from app.modules.users.models import Customer, InternalAccount
from app.modules.vouchers import repository as repo
from app.modules.vouchers.models import (
    CustomerVoucher,
    VoucherProgram,
    VoucherRecipient,
    VoucherRedemption,
    VoucherRelease,
)
from app.modules.vouchers.schemas import (
    AudienceInput,
    BasketItem,
    Channel,
    ProgramDTO,
    ProgramInput,
    ProgramPatch,
    PromotionDTO,
    PublishInput,
    ReleaseDTO,
    ReleaseInput,
    ReleasePatch,
    ReleaseStatus,
    ValidationDTO,
    VoucherStatus,
    WalletVoucherDTO,
)

RULE_FIELDS = (
    "discount_type",
    "discount_value",
    "max_discount_amount",
    "min_spend_amount",
)


@dataclass
class QuoteLineInput:
    variant_id: str
    product_id: str
    category_id: str | None
    unit_list_price: int
    quantity: int


@dataclass
class VoucherEvalResult:
    eligible: bool
    eligible_subtotal: int
    discount_amount: int
    reason: str | None
    reason_code: str | None
    snapshot: dict[str, Any] | None


def now() -> datetime:
    return datetime.now(UTC)


def fail(code: str, message: str, status: int = 409) -> NoReturn:
    raise HTTPException(status, {"code": code, "message": message})


def required[T](value: T | None) -> T:
    if value is None:
        fail("NOT_FOUND", "Không tìm thấy dữ liệu.", 404)
    return value


def versioned(row: VoucherProgram | VoucherRelease, version: int) -> None:
    if row.version != version:
        fail("VERSION_CONFLICT", "Dữ liệu đã thay đổi. Vui lòng tải lại.")


def effective_status(row: VoucherRelease) -> str:
    if row.status != "DRAFT" and now() >= row.ends_at:
        return "ENDED"
    if row.status == "SCHEDULED" and row.starts_at <= now():
        return "ACTIVE" if now() < row.ends_at else "ENDED"
    return row.status


def allocate_unique_voucher_code(db: Session) -> str:
    for _ in range(20):
        code = generate_voucher_code()
        exists = db.scalar(
            select(CustomerVoucher.id).where(CustomerVoucher.voucher_code == code)
        )
        if exists is None:
            return code
    raise HTTPException(503, "Không thể cấp mã voucher duy nhất, vui lòng thử lại.")


def discount(rule: dict[str, Any], eligible_subtotal: int) -> int:
    if eligible_subtotal <= 0:
        return 0
    if rule["discount_type"] == "FIXED":
        return min(eligible_subtotal, rule["discount_value"])
    return min(
        eligible_subtotal,
        rule["max_discount_amount"],
        eligible_subtotal * rule["discount_value"] // 100,
    )


def release_matches_variant(
    scope_snapshot: dict[str, Any],
    *,
    variant_id: str,
    product_id: str,
    category_id: str | None,
) -> bool:
    scope_type = str(scope_snapshot.get("scope_type") or "ALL").upper()
    scope_ids = {str(x) for x in (scope_snapshot.get("scope_ids") or [])}
    if scope_type == "ALL":
        return True
    if scope_type == "CATEGORY":
        return category_id is not None and category_id in scope_ids
    if scope_type == "PRODUCT":
        return product_id in scope_ids
    if scope_type == "VARIANT":
        return variant_id in scope_ids
    return False


def active_public_releases(
    db: Session, *, ts: datetime | None = None
) -> list[VoucherRelease]:
    moment = ts or now()
    return list(
        db.scalars(
            select(VoucherRelease)
            .where(
                VoucherRelease.channel == "PUBLIC",
                VoucherRelease.status.in_(["ACTIVE", "SCHEDULED"]),
                VoucherRelease.starts_at <= moment,
                VoucherRelease.ends_at > moment,
            )
            .order_by(VoucherRelease.ends_at.asc(), VoucherRelease.created_at.desc())
        )
    )


def public_catalog_vouchers(
    db: Session, release_id: UUID | None = None, customer_id: UUID | None = None
) -> dict[str, list[UUID]]:
    """Read-only Catalog contract: claimable PUBLIC releases by active SKU."""
    return repo.public_catalog_matches(db, release_id, customer_id)


def check_staff(db: Session, staff_id: UUID | None) -> None:
    if staff_id is None:
        return
    # Khóa chia sẻ: không giao việc cho người đang bị khóa trong giao dịch khác.
    acc = db.get(
        InternalAccount,
        staff_id,
        with_for_update={"read": True},
        populate_existing=True,
    )
    if acc is None or acc.role_code != "STAFF":
        fail("INVALID_STAFF", "Cần tài khoản STAFF đang hoạt động.", 422)
    if acc.status != "ACTIVE":
        fail("INVALID_STAFF", "Nhân viên chưa kích hoạt hoặc đang bị khóa.", 422)


def scoped_release(
    db: Session, release_id: UUID, actor: InternalAccount, *, lock: bool = False
) -> VoucherRelease:
    if actor.status != "ACTIVE":
        fail("ACCOUNT_INACTIVE", "Tài khoản nội bộ không còn hoạt động.", 403)
    row = required(repo.release(db, release_id, lock=lock))
    if actor.role_code != "ADMIN" and (
        actor.role_code != "STAFF" or row.assigned_staff_id != actor.id
    ):
        fail("NOT_FOUND", "Không tìm thấy đợt được phân công.", 404)
    return row


def snapshots(
    db: Session, program: VoucherProgram
) -> tuple[dict[str, Any], dict[str, Any]]:
    items = repo.scope_items(db, program.scope_type, program.scope_ids)
    if len(items) != len(program.scope_ids):
        fail("INVALID_SCOPE", "Phạm vi chứa ID không tồn tại.", 422)
    return (
        {
            **{key: getattr(program, key) for key in RULE_FIELDS},
            "program_name": program.name,
            "description": program.description or "",
        },
        {
            "scope_type": program.scope_type,
            "scope_ids": program.scope_ids,
            "items": items,
        },
    )


def save_program(
    db: Session,
    actor: InternalAccount,
    data: ProgramInput | ProgramPatch,
    program_id: UUID | None = None,
) -> VoucherProgram:
    row = (
        required(repo.program(db, program_id, lock=True))
        if program_id
        else VoucherProgram(
            program_code=next_program_code(db),
            created_by=actor.id,
        )
    )
    if isinstance(data, ProgramPatch):
        versioned(row, data.version)
        row.version += 1
        if data.archived is not None:
            row.archived_at = now() if data.archived else None
        values = {key: getattr(row, key) for key in ProgramInput.model_fields}
        values["description"] = values.get("description") or ""
        values.update(
            data.model_dump(exclude={"version", "archived"}, exclude_unset=True)
        )
        try:
            values = ProgramInput.model_validate(values).model_dump()
        except ValidationError:
            fail("INVALID_PROGRAM", "Quy tắc chương trình không hợp lệ.", 422)
    else:
        values = data.model_dump()
    for key, value in values.items():
        setattr(row, key, value)
    snapshots(db, row)
    db.add(row)
    db.flush()
    record_audit(
        db,
        actor_type="INTERNAL",
        internal_account_id=actor.id,
        actor_role=actor.role_code,
        action="VOUCHER_PROGRAM_UPDATED" if program_id else "VOUCHER_PROGRAM_CREATED",
        entity_type="VOUCHER_PROGRAM",
        entity_id=str(row.id),
        changes={"program_code": row.program_code, "version": row.version},
    )
    db.commit()
    return row


def save_release(
    db: Session,
    program_id: UUID,
    data: ReleaseInput | ReleasePatch,
    release_id: UUID | None = None,
    *,
    actor: InternalAccount | None = None,
) -> VoucherRelease:
    row = (
        required(repo.release(db, release_id, lock=True))
        if release_id
        else VoucherRelease(
            program_id=program_id,
            code=next_release_code(db),
        )
    )
    program = required(repo.program(db, program_id, lock=True))
    if program.archived_at:
        fail("PROGRAM_ARCHIVED", "Chương trình đã lưu trữ.")
    if isinstance(data, ReleasePatch):
        versioned(row, data.version)
        if row.status != "DRAFT":
            fail("RELEASE_IMMUTABLE", "Chỉ được sửa đợt nháp.")
        row.version += 1
        values = {key: getattr(row, key) for key in ReleaseInput.model_fields}
        values.update(data.model_dump(exclude={"version"}, exclude_unset=True))
        try:
            data = ReleaseInput.model_validate(values)
        except ValidationError:
            fail("INVALID_RELEASE", "Thông tin đợt phát hành không hợp lệ.", 422)
    check_staff(db, data.assigned_staff_id)
    if data.ends_at <= now():
        fail("VOUCHER_EXPIRED", "Hạn kết thúc phải ở tương lai.", 422)
    for key, value in data.model_dump(exclude={"version"}).items():
        setattr(row, key, value)
    row.rule_snapshot, row.scope_snapshot = snapshots(db, program)
    db.add(row)
    db.flush()
    if actor is not None:
        record_audit(
            db,
            actor_type="INTERNAL",
            internal_account_id=actor.id,
            actor_role=actor.role_code,
            action="VOUCHER_RELEASE_UPDATED"
            if release_id
            else "VOUCHER_RELEASE_CREATED",
            entity_type="VOUCHER_RELEASE",
            entity_id=str(row.id),
            changes={"code": row.code, "version": row.version},
        )
    db.commit()
    return row


def assign(
    db: Session,
    release_id: UUID,
    staff_id: UUID | None,
    version: int,
    actor: InternalAccount,
) -> VoucherRelease:
    check_staff(db, staff_id)
    row = required(repo.release(db, release_id, lock=True))
    versioned(row, version)
    row.assigned_staff_id = staff_id
    row.version += 1
    record_audit(
        db,
        actor_type="INTERNAL",
        internal_account_id=actor.id,
        actor_role=actor.role_code,
        action="VOUCHER_RELEASE_ASSIGNED",
        entity_type="VOUCHER_RELEASE",
        entity_id=str(row.id),
        changes={
            "code": row.code,
            "version": row.version,
            "assigned_staff_id": str(staff_id) if staff_id else None,
        },
    )
    db.commit()
    return row


def release_dto(
    db: Session, row: VoucherRelease, *, staff: bool = False, details: bool = True
) -> ReleaseDTO:
    counts = dict(
        db.execute(
            select(CustomerVoucher.status, func.count())
            .where(CustomerVoucher.release_id == row.id)
            .group_by(CustomerVoucher.status)
        ).all()
    )
    expired_available = (
        db.scalar(
            select(func.count())
            .select_from(CustomerVoucher)
            .where(
                CustomerVoucher.release_id == row.id,
                CustomerVoucher.status == "AVAILABLE",
                or_(
                    CustomerVoucher.expires_at <= now(),
                    row.status == "ENDED",
                    row.ends_at <= now(),
                ),
            )
        )
        or 0
    )
    recipient_result = (
        recipient_page(db, row.id, 1, 20, staff=staff) if details else None
    )
    summary = dict(
        db.execute(
            select(VoucherRecipient.status, func.count())
            .where(VoucherRecipient.release_id == row.id)
            .group_by(VoucherRecipient.status)
        ).all()
    )
    unresolved_count = (
        db.scalar(
            text("""SELECT coalesce(sum(jsonb_array_length(
        coalesce(changes->'unresolved_recipients', '[]'::jsonb))),0)
        FROM audit_logs WHERE action='VOUCHER_PUBLISH' AND entity_id=:id"""),
            {"id": str(row.id)},
        )
        or 0
    )
    return ReleaseDTO(
        id=row.id,
        code=row.code,
        release_code=row.code,
        promo_code=row.promo_code,
        program_id=row.program_id,
        title=row.title,
        channel=row.channel,
        status=effective_status(row),
        version=row.version,
        starts_at=row.starts_at,
        ends_at=row.ends_at,
        quota=row.quota,
        issued_count=row.issued_count,
        assigned_staff_id=row.assigned_staff_id,
        rule_snapshot=row.rule_snapshot,
        scope_snapshot=row.scope_snapshot,
        held_count=int(counts.get("HELD", 0)),
        used_count=int(counts.get("USED", 0)),
        expired_count=int(counts.get("EXPIRED", 0)) + int(expired_available),
        recipient_total=recipient_result["total"]
        if recipient_result
        else sum(summary.values()) + int(unresolved_count),
        selected_count=int(summary.get("SELECTED", 0)),
        skipped_count=int(summary.get("SKIPPED", 0)) + int(unresolved_count),
        recipients=recipient_result["items"] if recipient_result else [],
    )


def recipient_page(
    db: Session, release_id: UUID, page: int, page_size: int, *, staff: bool = False
) -> dict[str, Any]:
    # Invalid ids cannot be inserted into an FK-backed audience; their durable
    # publish audit supplies rejected rows alongside the real audience/wallet.
    cte = """WITH recipients AS (
      SELECT c.id customer_id, vr.status, vr.reason, c.email, cv.id voucher_id,
             cv.voucher_code, e.id delivery_id, e.status mail_status,
             e.attempt_count attempts, e.last_error_code, '0' stable_key
      FROM voucher_recipients vr JOIN customers c ON c.id=vr.customer_id
      LEFT JOIN customer_vouchers cv ON cv.release_id=vr.release_id AND cv.customer_id=c.id
      LEFT JOIN email_outbox e ON e.voucher_id=cv.id AND e.event_type='VOUCHER_GRANTED'
      WHERE vr.release_id=:id
      UNION ALL
      SELECT c.id, 'GRANTED', NULL, c.email, cv.id, cv.voucher_code, e.id, e.status,
             e.attempt_count, e.last_error_code, '1'
      FROM customer_vouchers cv JOIN customers c ON c.id=cv.customer_id
      LEFT JOIN email_outbox e ON e.voucher_id=cv.id AND e.event_type='VOUCHER_GRANTED'
      WHERE cv.release_id=:id AND NOT EXISTS (SELECT 1 FROM voucher_recipients vr
        WHERE vr.release_id=cv.release_id AND vr.customer_id=cv.customer_id)
      UNION ALL
      SELECT (item->>'customer_id')::uuid, 'SKIPPED', item->>'reason', NULL,
             NULL::uuid, NULL, NULL::uuid, NULL, NULL::integer, NULL, ord::text
      FROM audit_logs a CROSS JOIN LATERAL jsonb_array_elements(
        coalesce(a.changes->'unresolved_recipients','[]'::jsonb)) WITH ORDINALITY AS x(item,ord)
      WHERE a.action='VOUCHER_PUBLISH' AND a.entity_id=:audit_id
    ) """
    params = {
        "id": release_id,
        "audit_id": str(release_id),
        "offset": (page - 1) * page_size,
        "limit": page_size,
    }
    total = db.scalar(text(cte + "SELECT count(*) FROM recipients"), params) or 0
    rows = db.execute(
        text(
            cte
            + "SELECT customer_id,status,reason,email,voucher_id,voucher_code,delivery_id,mail_status,attempts,last_error_code FROM recipients ORDER BY customer_id,stable_key OFFSET :offset LIMIT :limit"
        ),
        params,
    ).mappings()
    items = []
    for row in rows:
        item = dict(row)
        if item["email"]:
            local, _, domain = item["email"].partition("@")
            item["email"] = f"{local[:1]}***@{domain}"
        items.append(item)
    return {"items": items, "total": total, "page": page, "page_size": page_size}


def audience_preview(
    db: Session, release_id: UUID, data: AudienceInput
) -> dict[str, Any]:
    row = required(repo.release(db, release_id))
    if row.channel != "TARGETED":
        fail("INVALID_CHANNEL", "Chỉ đợt tặng riêng được chọn khách.", 422)
    items = repo.audience(db, data.model_dump())
    return {
        "items": items,
        "total": len(items),
        "over_quota": len(items) > row.quota,
        "quota": row.quota,
    }


def publish(
    db: Session,
    release_id: UUID,
    actor: InternalAccount,
    data: PublishInput,
    key: str,
    environment: str,
) -> VoucherRelease:
    row = required(repo.release(db, release_id, lock=True))
    digest = hashlib.sha256(key.encode()).hexdigest()
    db.execute(
        text("SELECT pg_advisory_xact_lock(hashtextextended(:key, 0))"),
        {"key": f"voucher-publish:{actor.id}:{digest}"},
    )
    request_hash = hashlib.sha256(data.model_dump_json().encode()).hexdigest()
    action = "VOUCHER_PUBLISH"
    records = db.execute(
        text(
            """
            SELECT changes FROM audit_logs
            WHERE actor_type = 'INTERNAL'
              AND internal_account_id = :actor
              AND action = :action
            """
        ),
        {"actor": actor.id, "action": action},
    ).scalars()
    for changes in records:
        if not isinstance(changes, dict):
            continue
        if changes.get("key") == digest:
            if (
                changes.get("release_id") != str(row.id)
                or changes.get("request_hash") != request_hash
            ):
                fail("IDEMPOTENCY_CONFLICT", "Khóa chống lặp đã dùng cho yêu cầu khác.")
            return row
    versioned(row, data.version)
    if row.status != "DRAFT":
        fail("RELEASE_IMMUTABLE", "Đợt này đã phát hành.")
    if row.ends_at <= now():
        fail("VOUCHER_EXPIRED", "Đợt đã hết hạn.")
    program = required(repo.program(db, row.program_id, lock=True))
    if program.archived_at:
        fail("PROGRAM_ARCHIVED", "Chương trình đã lưu trữ.")
    row.rule_snapshot, row.scope_snapshot = snapshots(db, program)
    ids = list(dict.fromkeys(data.customer_ids))
    if row.channel == "PUBLIC" and (ids or data.audience_filter):
        fail("INVALID_CHANNEL", "Đợt công khai không nhận danh sách khách.", 422)
    seen = set()
    unresolved = []
    for customer_id in data.customer_ids:
        if customer_id in seen:
            unresolved.append(
                {
                    "customer_id": str(customer_id),
                    "status": "SKIPPED",
                    "reason": "DUPLICATE_CUSTOMER",
                }
            )
        seen.add(customer_id)
    if row.channel == "TARGETED":
        if not ids:
            fail("INVALID_AUDIENCE", "Chưa chọn khách nhận.", 422)
        existing_ids = set(db.scalars(select(Customer.id).where(Customer.id.in_(ids))))
        unresolved += [
            {"customer_id": str(i), "status": "SKIPPED", "reason": "CUSTOMER_NOT_FOUND"}
            for i in ids
            if i not in existing_ids
        ]
        for customer_id in sorted(existing_ids):
            db.add(
                VoucherRecipient(
                    release_id=row.id,
                    customer_id=customer_id,
                    selected_by=actor.id,
                    status="SELECTED",
                )
            )
        row.audience_filter = (
            data.audience_filter.model_dump(mode="json")
            if data.audience_filter
            else None
        )
    row.status = "SCHEDULED" if row.starts_at > now() else "ACTIVE"
    row.published_by, row.published_at = actor.id, now()
    row.version += 1
    db.flush()
    if row.channel == "TARGETED" and row.status == "ACTIVE":
        from app.modules.vouchers.issuance import issue_selected

        issue_selected(db, row, environment, now())
    record_audit(
        db,
        actor_type="INTERNAL",
        internal_account_id=actor.id,
        actor_role=actor.role_code,
        action=action,
        entity_type="VOUCHER_RELEASE",
        entity_id=str(row.id),
        changes={
            "release_id": str(row.id),
            "code": row.code,
            "key": digest,
            "request_hash": request_hash,
            "unresolved_recipients": unresolved,
        },
    )
    db.commit()
    return row


def transition(
    db: Session,
    row: VoucherRelease,
    version: int,
    action: str,
    reason: str,
    actor: InternalAccount,
) -> VoucherRelease:
    versioned(row, version)
    status = effective_status(row)
    if action == "pause" and status not in {"ACTIVE", "SCHEDULED"}:
        fail("INVALID_TRANSITION", "Chỉ tạm dừng đợt đang mở hoặc đã lên lịch.")
    if action == "resume" and (status != "PAUSED" or row.ends_at <= now()):
        fail("INVALID_TRANSITION", "Không thể tiếp tục đợt này.")
    if action == "end" and status not in {"ACTIVE", "SCHEDULED", "PAUSED"}:
        fail("INVALID_TRANSITION", "Không thể kết thúc đợt này.")
    if action == "pause":
        row.status, row.paused_reason = "PAUSED", reason
    elif action == "end":
        row.status, row.ended_reason = "ENDED", reason
        for recipient in db.scalars(
            select(VoucherRecipient).where(
                VoucherRecipient.release_id == row.id,
                VoucherRecipient.status == "SELECTED",
            )
        ):
            recipient.status, recipient.reason = "SKIPPED", "RELEASE_ENDED"
        notif_service.cancel_pending_voucher_emails(db, row.id)
    else:
        row.status = (
            "SCHEDULED"
            if row.starts_at > now()
            or db.scalar(
                select(VoucherRecipient.id)
                .where(
                    VoucherRecipient.release_id == row.id,
                    VoucherRecipient.status == "SELECTED",
                )
                .limit(1)
            )
            else "ACTIVE"
        )
    row.version += 1
    record_audit(
        db,
        actor_type="INTERNAL",
        internal_account_id=actor.id,
        actor_role=actor.role_code,
        action=f"VOUCHER_RELEASE_{action.upper()}",
        entity_type="VOUCHER_RELEASE",
        entity_id=str(row.id),
        changes={"code": row.code, "version": row.version, "status": row.status},
        reason=reason,
    )
    db.commit()
    return row


def wallet_status(
    voucher: CustomerVoucher, release: VoucherRelease, *, moment: datetime | None = None
) -> str:
    return (
        "EXPIRED"
        if voucher.status == "AVAILABLE"
        and (
            voucher.expires_at <= (moment or now())
            or release.ends_at <= (moment or now())
            or release.status == "ENDED"
        )
        else voucher.status
    )


def wallet_dto(
    db: Session, voucher: CustomerVoucher, row: VoucherRelease | None = None
) -> WalletVoucherDTO:
    row = row or required(repo.release(db, voucher.release_id))
    order_id = db.scalar(
        select(VoucherRedemption.order_id).where(
            VoucherRedemption.voucher_id == voucher.id,
            VoucherRedemption.status.in_(["HELD", "USED"]),
        )
    )
    scope = row.scope_snapshot
    if "items" not in scope:
        scope = repo.public_scope(db, scope)
    return WalletVoucherDTO(
        id=voucher.id,
        voucher_code=voucher.voucher_code,
        release_id=row.id,
        title=row.title,
        channel=row.channel,
        status=wallet_status(voucher, row),
        starts_at=row.starts_at,
        expires_at=voucher.expires_at,
        rule=row.rule_snapshot,
        scope=scope,
        order_id=order_id,
    )


def promotion_dto(
    db: Session, row: VoucherRelease, customer: Customer | None
) -> PromotionDTO:
    voucher = repo.owned(db, row.id, customer.id) if customer is not None else None
    variants, total = repo.applicable_variants(db, row.scope_snapshot)
    prog_name = row.rule_snapshot.get("program_name")
    desc = row.rule_snapshot.get("description")
    if prog_name is None or desc is None:
        prog = db.get(VoucherProgram, row.program_id)
        prog_name = prog_name or (prog.name if prog else row.title)
        desc = desc if desc is not None else (prog.description or "" if prog else "")
    return PromotionDTO(
        id=row.id,
        code=row.code,
        promo_code=row.promo_code,
        title=row.title,
        program_name=str(prog_name),
        description=str(desc),
        rule=row.rule_snapshot,
        scope=repo.public_scope(db, row.scope_snapshot),
        starts_at=row.starts_at,
        ends_at=row.ends_at,
        quota=row.quota,
        issued_count=row.issued_count,
        remaining_quota=max(0, row.quota - row.issued_count),
        claimed_by_me=voucher is not None,
        my_voucher_status=wallet_status(voucher, row) if voucher else None,
        applicable_variants=variants,
        applicable_variants_total=total,
    )


def public_release(db: Session, release_id: UUID) -> VoucherRelease:
    row = required(repo.release(db, release_id))
    if (
        row.channel != "PUBLIC"
        or effective_status(row) != "ACTIVE"
        or not row.starts_at <= now() < row.ends_at
    ):
        fail("NOT_FOUND", "Không tìm thấy khuyến mãi đang mở.", 404)
    return row


def claim(
    db: Session, release_id: UUID, customer_id: UUID
) -> tuple[WalletVoucherDTO, bool]:
    row = required(repo.release(db, release_id, lock=True))
    if row.channel != "PUBLIC" or row.status == "DRAFT":
        fail("NOT_FOUND", "Không tìm thấy khuyến mãi.", 404)
    existing = repo.owned(db, row.id, customer_id)
    if existing:
        return wallet_dto(db, existing, row), False
    if now() >= row.ends_at:
        fail("VOUCHER_EXPIRED", "Đợt khuyến mãi đã hết hạn.")
    if row.status == "PAUSED":
        fail("VOUCHER_PAUSED", "Đợt đang tạm dừng nhận.")
    if effective_status(row) != "ACTIVE" or row.starts_at > now():
        fail("VOUCHER_UNAVAILABLE", "Đợt chưa mở hoặc đã kết thúc.")
    if row.issued_count >= row.quota:
        fail("VOUCHER_OUT_OF_QUOTA", "Voucher đã hết lượt nhận.")
    voucher = CustomerVoucher(
        voucher_code=allocate_unique_voucher_code(db),
        release_id=row.id,
        customer_id=customer_id,
        expires_at=row.ends_at,
    )
    db.add(voucher)
    row.issued_count += 1
    db.flush()
    result = wallet_dto(db, voucher, row)
    db.commit()
    return result, True


def validate(
    db: Session, customer_id: UUID, voucher_id: UUID, items: list[BasketItem]
) -> ValidationDTO:
    result = evaluate_voucher_discount(
        db,
        customer_id=customer_id,
        voucher_id=voucher_id,
        lines=[
            QuoteLineInput(item.variant_id, "", None, 0, item.quantity)
            for item in items
        ],
    )
    return ValidationDTO(
        eligible=result.eligible,
        eligible_subtotal=result.eligible_subtotal,
        discount_amount=result.discount_amount,
        reason=result.reason_code,
    )


def evaluate_voucher_discount(
    db: Session,
    *,
    customer_id: UUID,
    voucher_id: UUID,
    lines: list[QuoteLineInput],
    ts: datetime | None = None,
) -> VoucherEvalResult:
    """One ownership/time/scope/minimum/visibility rule for HTTP and Checkout.

    Catalog owns current public SKU visibility and list prices. Caller-supplied
    metadata/prices never override that source, even for internal callers.
    """
    moment = ts or now()

    def rejected(code: str, subtotal: int = 0) -> VoucherEvalResult:
        return VoucherEvalResult(False, subtotal, 0, code, code, None)

    voucher = db.get(CustomerVoucher, voucher_id)
    if voucher is None or voucher.customer_id != customer_id:
        return rejected("VOUCHER_NOT_OWNED")
    release = db.get(VoucherRelease, voucher.release_id)
    if release is None:
        return rejected("VOUCHER_EXPIRED")
    status = wallet_status(voucher, release, moment=moment)
    if status != "AVAILABLE":
        return rejected(f"VOUCHER_{status}")
    if release.starts_at > moment or release.status not in {
        "SCHEDULED",
        "ACTIVE",
        "PAUSED",
    }:
        return rejected("VOUCHER_UNAVAILABLE")
    quantities: dict[str, int] = {}
    for line in lines:
        if line.quantity <= 0:
            return rejected("INVALID_ITEMS")
        quantities[line.variant_id] = quantities.get(line.variant_id, 0) + line.quantity
    if not quantities or len(quantities) > 100:
        return rejected("INVALID_ITEMS")
    from app.modules.catalog.schemas import CatalogQuery
    from app.modules.catalog.service import public_catalog

    products = public_catalog(
        db, CatalogQuery(page_size=100), variant_ids=list(quantities)
    )["items"]
    actual = {v["id"]: (p, v) for p in products for v in p["variants"]}
    if set(actual) != set(quantities):
        return rejected("INVALID_ITEMS")
    subtotal = sum(
        v["list_price"] * quantities[v["id"]]
        for p, v in actual.values()
        if release_matches_variant(
            release.scope_snapshot,
            variant_id=v["id"],
            product_id=p["id"],
            category_id=p["category"],
        )
    )
    if subtotal <= 0:
        return rejected("NO_ELIGIBLE_ITEMS")
    if subtotal < release.rule_snapshot.get("min_spend_amount", 0):
        return rejected("MIN_SPEND_NOT_MET", subtotal)
    amount = discount(release.rule_snapshot, subtotal)
    snapshot = {
        "voucher_id": str(voucher.id),
        "voucher_code": voucher.voucher_code,
        "release_id": str(release.id),
        "release_code": release.code,
        "title": release.title,
        "channel": release.channel,
        "rule_snapshot": release.rule_snapshot,
        "scope_snapshot": release.scope_snapshot,
        "eligible_subtotal": subtotal,
        "discount_amount": amount,
    }
    return VoucherEvalResult(True, subtotal, amount, None, None, snapshot)


def lock_voucher(
    db: Session, voucher_id: UUID
) -> tuple[CustomerVoucher, VoucherRelease]:
    release_id = db.scalar(
        select(CustomerVoucher.release_id).where(CustomerVoucher.id == voucher_id)
    )
    row = required(repo.release(db, required(release_id), lock=True))
    voucher = required(
        db.scalar(
            select(CustomerVoucher)
            .where(CustomerVoucher.id == voucher_id)
            .with_for_update()
            .execution_options(populate_existing=True)
        )
    )
    return voucher, row


def hold_voucher_for_order(
    db: Session,
    *,
    customer_id: UUID,
    voucher_id: UUID,
    order_id: UUID,
    lines: list[QuoteLineInput],
) -> tuple[int, dict[str, Any]]:
    """Lock order -> release -> customer_voucher -> redemption (ERD v7 composite FKs)."""
    order_customer = db.execute(
        text("SELECT customer_id FROM orders WHERE id = :id FOR UPDATE"),
        {"id": order_id},
    ).scalar_one_or_none()
    voucher, _ = lock_voucher(db, voucher_id)
    if order_customer != customer_id or voucher.customer_id != customer_id:
        fail("VOUCHER_NOT_OWNED", "Voucher/đơn hàng không thuộc khách.", 403)
    existing = db.scalar(
        select(VoucherRedemption).where(VoucherRedemption.order_id == order_id)
    )
    if existing is not None:
        if existing.voucher_id == voucher_id and existing.status in {"HELD", "USED"}:
            # A held order keeps its agreed snapshot even after early release end.
            stored = db.execute(
                text("SELECT voucher_snapshot FROM orders WHERE id=:id"),
                {"id": order_id},
            ).scalar_one()
            return existing.discount_amount, stored or {}
        fail("REDEMPTION_CONFLICT", "Đơn đã có lịch sử áp dụng voucher.")
    result = evaluate_voucher_discount(
        db, customer_id=customer_id, voucher_id=voucher_id, lines=lines
    )
    if not result.eligible or result.snapshot is None:
        fail(
            result.reason_code or "VOUCHER_UNAVAILABLE",
            result.reason or "Voucher không đủ điều kiện áp dụng.",
        )
    voucher.status = "HELD"
    redemption = VoucherRedemption(
        voucher_id=voucher.id,
        order_id=order_id,
        customer_id=customer_id,
        discount_amount=result.discount_amount,
        status="HELD",
        held_at=now(),
    )
    db.add(redemption)
    db.flush()
    return result.discount_amount, result.snapshot


def mark_voucher_used(db: Session, *, order_id: UUID) -> VoucherRedemption | None:
    db.execute(
        text("SELECT id FROM orders WHERE id = :id FOR UPDATE"), {"id": order_id}
    )
    voucher_id = db.scalar(
        select(VoucherRedemption.voucher_id).where(
            VoucherRedemption.order_id == order_id
        )
    )
    if voucher_id is None:
        return None
    voucher, _ = lock_voucher(db, voucher_id)
    redemption = required(
        db.scalar(
            select(VoucherRedemption)
            .where(VoucherRedemption.order_id == order_id)
            .with_for_update()
            .execution_options(populate_existing=True)
        )
    )
    if redemption.status == "RELEASED":
        fail("REDEMPTION_CONFLICT", "Không thể chốt lượt đã hoàn.")
    if redemption.status == "HELD":
        redemption.status = "USED"
        redemption.used_at = now()
        voucher.status = "USED"
        db.flush()
    return redemption


def release_voucher_for_order(
    db: Session, *, order_id: UUID
) -> VoucherRedemption | None:
    db.execute(
        text("SELECT id FROM orders WHERE id = :id FOR UPDATE"), {"id": order_id}
    )
    voucher_id = db.scalar(
        select(VoucherRedemption.voucher_id).where(
            VoucherRedemption.order_id == order_id
        )
    )
    if voucher_id is None:
        return None
    voucher, _ = lock_voucher(db, voucher_id)
    redemption = required(
        db.scalar(
            select(VoucherRedemption)
            .where(VoucherRedemption.order_id == order_id)
            .with_for_update()
            .execution_options(populate_existing=True)
        )
    )
    if redemption.status == "USED":
        fail("VOUCHER_USED", "Không tự hoàn voucher đã chốt.")
    if redemption.status == "HELD":
        redemption.status = "RELEASED"
        redemption.released_at = now()
        voucher.status = "AVAILABLE" if voucher.expires_at > now() else "EXPIRED"
        db.flush()
    return redemption


release_voucher_redemption = release_voucher_for_order


def release_page(
    db: Session,
    actor: InternalAccount,
    channel: Channel | None,
    status: ReleaseStatus | None,
    program_id: UUID | None,
    page: int,
    page_size: int,
) -> dict[str, Any]:
    query = select(VoucherRelease)
    if actor.role_code != "ADMIN":
        query = query.where(VoucherRelease.assigned_staff_id == actor.id)
    if channel:
        query = query.where(VoucherRelease.channel == channel)
    if status == "ACTIVE":
        query = query.where(
            or_(
                VoucherRelease.status == "ACTIVE",
                (VoucherRelease.status == "SCHEDULED")
                & (VoucherRelease.starts_at <= now()),
            ),
            VoucherRelease.ends_at > now(),
        )
    elif status == "ENDED":
        query = query.where(
            or_(
                VoucherRelease.status == "ENDED",
                (VoucherRelease.status != "DRAFT") & (VoucherRelease.ends_at <= now()),
            )
        )
    elif status == "SCHEDULED":
        query = query.where(
            VoucherRelease.status == "SCHEDULED",
            VoucherRelease.starts_at > now(),
            VoucherRelease.ends_at > now(),
        )
    elif status == "PAUSED":
        query = query.where(
            VoucherRelease.status == "PAUSED", VoucherRelease.ends_at > now()
        )
    elif status:
        query = query.where(VoucherRelease.status == status)
    if program_id:
        query = query.where(VoucherRelease.program_id == program_id)
    total = int(db.scalar(select(func.count()).select_from(query.subquery())) or 0)
    rows = db.scalars(
        query.order_by(VoucherRelease.created_at.desc(), VoucherRelease.id)
        .offset((page - 1) * page_size)
        .limit(page_size)
    )
    return {
        "items": [
            release_dto(db, r, staff=actor.role_code != "ADMIN", details=False)
            for r in rows
        ],
        "total": total,
        "page": page,
        "page_size": page_size,
    }


def program_page(
    db: Session, archived: bool | None, q: str, page: int, page_size: int
) -> dict[str, Any]:
    query = select(VoucherProgram)
    if archived is not None:
        query = query.where(
            VoucherProgram.archived_at.is_not(None)
            if archived
            else VoucherProgram.archived_at.is_(None)
        )
    if q:
        query = query.where(VoucherProgram.name.icontains(q, autoescape=True))
    total = int(db.scalar(select(func.count()).select_from(query.subquery())) or 0)
    rows = db.scalars(
        query.order_by(VoucherProgram.created_at.desc(), VoucherProgram.id)
        .offset((page - 1) * page_size)
        .limit(page_size)
    )
    return {
        "items": [
            ProgramDTO(
                id=r.id,
                program_code=r.program_code,
                name=r.name,
                description=r.description or "",
                discount_type=r.discount_type,
                discount_value=r.discount_value,
                max_discount_amount=r.max_discount_amount,
                min_spend_amount=r.min_spend_amount,
                scope_type=r.scope_type,
                scope_ids=r.scope_ids,
                version=r.version,
                archived_at=r.archived_at,
            )
            for r in rows
        ],
        "total": total,
        "page": page,
        "page_size": page_size,
    }


def list_promotions(db: Session, customer: Customer | None) -> list[PromotionDTO]:
    rows = db.scalars(
        select(VoucherRelease)
        .where(
            VoucherRelease.channel == "PUBLIC",
            VoucherRelease.status.in_(["ACTIVE", "SCHEDULED"]),
            VoucherRelease.starts_at <= now(),
            VoucherRelease.ends_at > now(),
        )
        .order_by(VoucherRelease.ends_at, VoucherRelease.id)
        .limit(200)
    )
    return [promotion_dto(db, r, customer) for r in rows]


def list_wallet(
    db: Session,
    customer: Customer,
    status: VoucherStatus | None,
    page: int = 1,
    page_size: int = 20,
) -> dict[str, Any]:
    from sqlalchemy import case

    moment = now()
    effective = case(
        (
            (CustomerVoucher.status == "AVAILABLE")
            & (
                (CustomerVoucher.expires_at <= moment)
                | (VoucherRelease.ends_at <= moment)
                | (VoucherRelease.status == "ENDED")
            ),
            "EXPIRED",
        ),
        else_=CustomerVoucher.status,
    )
    base = (
        select(CustomerVoucher)
        .join(VoucherRelease, VoucherRelease.id == CustomerVoucher.release_id)
        .where(
            CustomerVoucher.customer_id == customer.id,
            VoucherRelease.status != "DRAFT",
            VoucherRelease.starts_at <= moment,
        )
    )
    counts = dict(
        db.execute(
            select(effective, func.count())
            .select_from(CustomerVoucher)
            .join(VoucherRelease, VoucherRelease.id == CustomerVoucher.release_id)
            .where(
                CustomerVoucher.customer_id == customer.id,
                VoucherRelease.status != "DRAFT",
                VoucherRelease.starts_at <= moment,
            )
            .group_by(effective)
        ).all()
    )
    if status:
        base = base.where(effective == status)
    total = db.scalar(select(func.count()).select_from(base.subquery())) or 0
    rows = db.scalars(
        base.order_by(
            case((effective == "AVAILABLE", 0), else_=1),
            CustomerVoucher.expires_at,
            CustomerVoucher.id,
        )
        .offset((page - 1) * page_size)
        .limit(page_size)
    )
    return {
        "items": [wallet_dto(db, row) for row in rows],
        "page": page,
        "page_size": page_size,
        "total": total,
        "counts": {
            key: counts.get(key, 0) for key in ("AVAILABLE", "HELD", "USED", "EXPIRED")
        },
    }
