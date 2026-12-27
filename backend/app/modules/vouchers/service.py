"""Voucher business rules. HTTP entry points commit; checkout helpers never commit.

Lock order for checkout callers: order -> release -> user_voucher -> redemption.
Never call a payment/mail provider while these locks or transactions are held.
"""

import hashlib
import json
from datetime import UTC, datetime
from typing import NoReturn, TypeVar
from uuid import UUID, uuid4

from fastapi import HTTPException
from pydantic import ValidationError
from sqlalchemy import func, or_, select, text
from sqlalchemy.orm import Session

from app.modules.users.models import User, user_role
from app.modules.vouchers import repository as repo
from app.modules.vouchers.models import (
    UserVoucher,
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
T = TypeVar("T")


def now() -> datetime:
    return datetime.now(UTC)


def fail(code: str, message: str, status: int = 409) -> NoReturn:
    raise HTTPException(status, {"code": code, "message": message})


def required(value: T | None) -> T:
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


def audit(
    db: Session,
    actor: UUID,
    action: str,
    entity_id: UUID,
    version: int,
    **details: object,
) -> None:
    db.execute(
        text(
            "INSERT INTO audit_logs(actor,action,entity) VALUES (:actor,:action,:entity)"
        ),
        {
            "actor": actor,
            "action": action,
            "entity": json.dumps({"id": str(entity_id), "version": version, **details}),
        },
    )


def customer_role(user: User) -> bool:
    return user_role(user) == "CUSTOMER"


def public_catalog_vouchers(
    db: Session, release_id: UUID | None = None, customer_id: UUID | None = None
) -> dict[str, list[UUID]]:
    """Read-only Catalog contract: claimable PUBLIC releases by active SKU.

    For an explicit release only, its wallet owner can also browse their issued
    AVAILABLE voucher, including TARGETED/paused/exhausted releases. No audience
    data is returned. Catalog combines IDs with its other SKU predicates.
    """
    return repo.public_catalog_matches(db, release_id, customer_id)


def check_staff(db: Session, staff_id: UUID | None) -> None:
    if staff_id is None:
        return
    user = db.get(User, staff_id)
    if user is None or user_role(user) != "STAFF":
        fail("INVALID_STAFF", "Cần tài khoản STAFF đang hoạt động.", 422)
    from app.modules.users.repository import is_user_suspended

    if is_user_suspended(db, staff_id):
        fail("INVALID_STAFF", "Nhân viên đang bị khóa.", 422)


def scoped_release(
    db: Session, release_id: UUID, user: User, *, lock: bool = False
) -> VoucherRelease:
    row = required(repo.release(db, release_id, lock=lock))
    if not user.admin and (
        user_role(user) != "STAFF" or row.assigned_staff_id != user.id
    ):
        fail("NOT_FOUND", "Không tìm thấy đợt được phân công.", 404)
    return row


def snapshots(db: Session, program: VoucherProgram) -> tuple[dict, dict]:
    items = repo.scope_items(db, program.scope_type, program.scope_ids)
    if len(items) != len(program.scope_ids):
        fail("INVALID_SCOPE", "Phạm vi chứa ID không tồn tại.", 422)
    return (
        {
            **{key: getattr(program, key) for key in RULE_FIELDS},
            "program_name": program.name,
            "description": program.description,
        },
        {
            "scope_type": program.scope_type,
            "scope_ids": program.scope_ids,
            "items": items,
        },
    )


def save_program(
    db: Session,
    actor: UUID,
    data: ProgramInput | ProgramPatch,
    program_id: UUID | None = None,
) -> VoucherProgram:
    row = (
        required(repo.program(db, program_id, lock=True))
        if program_id
        else VoucherProgram(created_by=actor)
    )
    if isinstance(data, ProgramPatch):
        versioned(row, data.version)
        row.version += 1
        if data.archived is not None:
            row.archived_at = now() if data.archived else None
        values = {key: getattr(row, key) for key in ProgramInput.model_fields}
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
    audit(
        db,
        actor,
        "VOUCHER_PROGRAM_UPDATED" if program_id else "VOUCHER_PROGRAM_CREATED",
        row.id,
        row.version,
    )
    db.commit()
    return row


def save_release(
    db: Session,
    program_id: UUID,
    data: ReleaseInput | ReleasePatch,
    release_id: UUID | None = None,
    *,
    actor: UUID | None = None,
) -> VoucherRelease:
    row = (
        required(repo.release(db, release_id, lock=True))
        if release_id
        else VoucherRelease(program_id=program_id)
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
        audit(
            db,
            actor,
            "VOUCHER_RELEASE_UPDATED" if release_id else "VOUCHER_RELEASE_CREATED",
            row.id,
            row.version,
        )
    db.commit()
    return row


def assign(
    db: Session, release_id: UUID, staff_id: UUID | None, version: int, actor: UUID
) -> VoucherRelease:
    row = required(repo.release(db, release_id, lock=True))
    versioned(row, version)
    check_staff(db, staff_id)
    row.assigned_staff_id = staff_id
    row.version += 1
    audit(
        db,
        actor,
        "VOUCHER_RELEASE_ASSIGNED",
        row.id,
        row.version,
        assigned_staff_id=str(staff_id) if staff_id else None,
    )
    db.commit()
    return row


def release_dto(
    db: Session, row: VoucherRelease, *, staff: bool = False, details: bool = True
) -> ReleaseDTO:
    counts = dict(
        db.execute(
            select(UserVoucher.status, func.count())
            .where(UserVoucher.release_id == row.id)
            .group_by(UserVoucher.status)
        ).all()
    )
    expired_available = (
        db.scalar(
            select(func.count())
            .select_from(UserVoucher)
            .where(
                UserVoucher.release_id == row.id,
                UserVoucher.status == "AVAILABLE",
                UserVoucher.expires_at <= now(),
            )
        )
        or 0
    )
    recipients = []
    if details:
        rows = db.execute(
            text("""
            SELECT uv.id AS voucher_id, u.email, e.id AS delivery_id, e.status AS mail_status,
                   e.attempts, e.last_error_code
            FROM user_vouchers uv JOIN users u ON u.id=uv.customer_id
            LEFT JOIN email_outbox e ON e.voucher_id=uv.id AND e.event_type='VOUCHER_GRANTED'
            WHERE uv.release_id=:id ORDER BY uv.issued_at, uv.id LIMIT 200
        """),
            {"id": row.id},
        ).mappings()
        for r in rows:
            item = dict(r)
            if staff and item["email"]:
                local, _, domain = item["email"].partition("@")
                item["email"] = local[:1] + "***@" + domain
            recipients.append(item)
    return ReleaseDTO(
        **{
            key: getattr(row, key)
            for key in (
                "id",
                "program_id",
                "title",
                "channel",
                "version",
                "starts_at",
                "ends_at",
                "quota",
                "issued_count",
                "assigned_staff_id",
                "rule_snapshot",
                "scope_snapshot",
            )
        },
        status=effective_status(row),
        held_count=counts.get("HELD", 0),
        used_count=counts.get("USED", 0),
        expired_count=counts.get("EXPIRED", 0) + expired_available,
        recipients=recipients,
    )


def audience_preview(db: Session, release_id: UUID, data: AudienceInput) -> dict:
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
    actor: UUID,
    data: PublishInput,
    key: str,
    environment: str,
) -> VoucherRelease:
    row = required(repo.release(db, release_id, lock=True))
    # Durable idempotency uses the existing audit log in the same transaction.
    # Hash the bounded key; never retain arbitrary header content in audit.
    digest = hashlib.sha256(key.encode()).hexdigest()
    db.execute(
        text("SELECT pg_advisory_xact_lock(hashtextextended(:key, 0))"),
        {"key": f"voucher-publish:{actor}:{digest}"},
    )
    request_hash = hashlib.sha256(data.model_dump_json().encode()).hexdigest()
    action = "VOUCHER_PUBLISH"
    records = db.execute(
        text("SELECT entity FROM audit_logs WHERE actor=:actor AND action=:action"),
        {"actor": actor, "action": action},
    ).scalars()
    for entity in records:
        record = json.loads(entity)
        if record.get("key") == digest:
            if (
                record["release_id"] != str(row.id)
                or record["request_hash"] != request_hash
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
    if len(ids) != len(data.customer_ids) or len(ids) > row.quota:
        fail("INVALID_AUDIENCE", "Danh sách trùng hoặc vượt hạn mức.", 422)
    if row.channel == "PUBLIC" and (ids or data.audience_filter):
        fail("INVALID_CHANNEL", "Đợt công khai không nhận danh sách khách.", 422)
    if row.channel == "TARGETED":
        if not ids:
            fail("INVALID_AUDIENCE", "Chưa chọn khách nhận.", 422)
        users = list(
            db.scalars(
                select(User).where(User.id.in_(ids)).order_by(User.id).with_for_update()
            )
        )
        from app.modules.users.repository import is_user_suspended

        if len(users) != len(ids) or any(
            not customer_role(u)
            or not u.verified
            or not u.email
            or is_user_suspended(db, u.id)
            for u in users
        ):
            fail(
                "INVALID_AUDIENCE",
                "Khách phải có email xác minh và tài khoản đang hoạt động.",
                422,
            )
        if data.audience_filter:
            eligible = {
                x["id"] for x in repo.audience(db, data.audience_filter.model_dump())
            }
            if not set(ids) <= eligible:
                fail("AUDIENCE_CHANGED", "Danh sách khách không còn thỏa điều kiện.")
            row.audience_filter = data.audience_filter.model_dump(mode="json")
        for user in users:
            voucher = UserVoucher(
                id=uuid4(),
                release_id=row.id,
                customer_id=user.id,
                expires_at=row.ends_at,
            )
            db.add(voucher)
            db.add(
                VoucherRecipient(
                    release_id=row.id,
                    customer_id=user.id,
                    selected_by=actor,
                    status="GRANTED",
                )
            )
            db.flush()
            # Queue only. VOUCHER_GRANTED delivery/template integration belongs to
            # the mail worker owner; no provider call, no success claim here.
            db.execute(
                text("""
                INSERT INTO email_outbox (recipient,event_type,dedup_key,payload,voucher_id,environment,mail_mode,available_at)
                VALUES (:email,'VOUCHER_GRANTED',:dedup,CAST(:payload AS jsonb),:voucher,:environment,'MOCK',:available)
            """),
                {
                    "email": user.email,
                    "dedup": f"voucher-granted:{voucher.id}",
                    "payload": json.dumps(
                        {
                            "voucher_id": str(voucher.id),
                            "release_id": str(row.id),
                            "title": row.title,
                            "expires_at": row.ends_at.isoformat(),
                        }
                    ),
                    "voucher": voucher.id,
                    "environment": environment,
                    "available": max(now(), row.starts_at),
                },
            )
        row.issued_count = len(ids)
    row.status = "SCHEDULED" if row.starts_at > now() else "ACTIVE"
    row.published_by, row.published_at = actor, now()
    row.version += 1
    db.execute(
        text(
            "INSERT INTO audit_logs(actor,action,entity) VALUES (:actor,:action,:entity)"
        ),
        {
            "actor": actor,
            "action": action,
            "entity": json.dumps(
                {"release_id": str(row.id), "key": digest, "request_hash": request_hash}
            ),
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
    actor: UUID,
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
    else:
        row.status = "SCHEDULED" if row.starts_at > now() else "ACTIVE"
    row.version += 1
    audit(
        db,
        actor,
        f"VOUCHER_RELEASE_{action.upper()}",
        row.id,
        row.version,
        reason=reason,
        status=row.status,
    )
    db.commit()
    return row


def wallet_status(voucher: UserVoucher) -> str:
    return (
        "EXPIRED"
        if voucher.status == "AVAILABLE" and voucher.expires_at <= now()
        else voucher.status
    )


def wallet_dto(
    db: Session, voucher: UserVoucher, row: VoucherRelease | None = None
) -> WalletVoucherDTO:
    row = row or required(repo.release(db, voucher.release_id))
    order_id = db.scalar(
        select(VoucherRedemption.order_id).where(
            VoucherRedemption.voucher_id == voucher.id,
            VoucherRedemption.state.in_(["HELD", "USED"]),
        )
    )
    return WalletVoucherDTO(
        id=voucher.id,
        release_id=row.id,
        title=row.title,
        channel=row.channel,
        status=wallet_status(voucher),
        starts_at=row.starts_at,
        expires_at=voucher.expires_at,
        rule=row.rule_snapshot,
        scope=row.scope_snapshot,
        order_id=order_id,
    )


def promotion_dto(db: Session, row: VoucherRelease, user: User | None) -> PromotionDTO:
    voucher = repo.owned(db, row.id, user.id) if user and customer_role(user) else None
    variants, total = repo.applicable_variants(db, row.scope_snapshot)
    return PromotionDTO(
        id=row.id,
        title=row.title,
        program_name=row.rule_snapshot["program_name"],
        description=row.rule_snapshot["description"],
        rule=row.rule_snapshot,
        scope=repo.public_scope(db, row.scope_snapshot),
        starts_at=row.starts_at,
        ends_at=row.ends_at,
        quota=row.quota,
        issued_count=row.issued_count,
        remaining_quota=max(0, row.quota - row.issued_count),
        claimed_by_me=voucher is not None,
        my_voucher_status=wallet_status(voucher) if voucher else None,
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
    db: Session, release_id: UUID, customer: UUID
) -> tuple[WalletVoucherDTO, bool]:
    row = required(repo.release(db, release_id, lock=True))
    if row.channel != "PUBLIC" or row.status == "DRAFT":
        fail("NOT_FOUND", "Không tìm thấy khuyến mãi.", 404)
    existing = repo.owned(db, row.id, customer)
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
    voucher = UserVoucher(
        release_id=row.id, customer_id=customer, expires_at=row.ends_at
    )
    db.add(voucher)
    row.issued_count += 1
    db.flush()
    result = wallet_dto(db, voucher, row)
    db.commit()
    return result, True


def discount(rule: dict, eligible_subtotal: int) -> int:
    if rule["discount_type"] == "FIXED":
        return min(eligible_subtotal, rule["discount_value"])
    return min(
        eligible_subtotal,
        rule["max_discount_amount"],
        eligible_subtotal * rule["discount_value"] // 100,
    )


def validate(
    db: Session, customer: UUID, voucher_id: UUID, items: list[BasketItem]
) -> ValidationDTO:
    voucher = db.get(UserVoucher, voucher_id)
    if voucher is None or voucher.customer_id != customer:
        return ValidationDTO(eligible=False, reason="VOUCHER_NOT_OWNED")
    row = required(repo.release(db, voucher.release_id))
    status = wallet_status(voucher)
    if status != "AVAILABLE":
        return ValidationDTO(eligible=False, reason=f"VOUCHER_{status}")
    if row.status == "ENDED" or now() >= row.ends_at:
        return ValidationDTO(eligible=False, reason="VOUCHER_EXPIRED")
    if row.starts_at > now() or row.status not in {"ACTIVE", "SCHEDULED", "PAUSED"}:
        return ValidationDTO(eligible=False, reason="VOUCHER_UNAVAILABLE")
    quantities: dict[str, int] = {}
    for item in items:
        quantities[item.variant_id] = quantities.get(item.variant_id, 0) + item.quantity
    lines = repo.basket(db, list(quantities))
    if len(lines) != len(quantities):
        return ValidationDTO(eligible=False, reason="INVALID_ITEMS")
    scope = row.scope_snapshot
    column = {"CATEGORY": "category", "PRODUCT": "product", "VARIANT": "id"}.get(
        scope["scope_type"]
    )
    subtotal = sum(
        line["list_price"] * quantities[line["id"]]
        for line in lines
        if column is None or line[column] in scope["scope_ids"]
    )
    if subtotal == 0:
        return ValidationDTO(eligible=False, reason="NO_ELIGIBLE_ITEMS")
    if subtotal < row.rule_snapshot["min_spend_amount"]:
        return ValidationDTO(
            eligible=False, eligible_subtotal=subtotal, reason="MIN_SPEND_NOT_MET"
        )
    return ValidationDTO(
        eligible=True,
        eligible_subtotal=subtotal,
        discount_amount=discount(row.rule_snapshot, subtotal),
    )


def lock_voucher(db: Session, voucher_id: UUID) -> tuple[UserVoucher, VoucherRelease]:
    release_id = db.scalar(
        select(UserVoucher.release_id).where(UserVoucher.id == voucher_id)
    )
    row = required(repo.release(db, required(release_id), lock=True))
    voucher = required(
        db.scalar(
            select(UserVoucher)
            .where(UserVoucher.id == voucher_id)
            .with_for_update()
            .execution_options(populate_existing=True)
        )
    )
    return voucher, row


def hold_voucher_for_order(
    db: Session,
    customer_id: UUID,
    voucher_id: UUID,
    order_id: UUID,
    items: list[BasketItem],
) -> VoucherRedemption:
    """Caller first locks its persisted order and owns commit/rollback."""
    order = db.execute(
        text("SELECT owner FROM orders WHERE id=:id FOR UPDATE"), {"id": order_id}
    ).scalar_one_or_none()
    voucher, _ = lock_voucher(db, voucher_id)
    if order != customer_id or voucher.customer_id != customer_id:
        fail("VOUCHER_NOT_OWNED", "Voucher/đơn hàng không thuộc khách.", 403)
    existing = db.scalar(
        select(VoucherRedemption).where(VoucherRedemption.order_id == order_id)
    )
    if existing:
        if existing.voucher_id == voucher_id and existing.state in {"HELD", "USED"}:
            return existing
        fail("REDEMPTION_CONFLICT", "Đơn đã có lịch sử áp dụng voucher.")
    result = validate(db, customer_id, voucher_id, items)
    if not result.eligible:
        fail(
            result.reason or "VOUCHER_UNAVAILABLE",
            "Voucher không đủ điều kiện áp dụng.",
        )
    redemption = VoucherRedemption(
        voucher_id=voucher_id, order_id=order_id, amount=result.discount_amount
    )
    voucher.status = "HELD"
    db.add(redemption)
    db.flush()
    return redemption


def mark_voucher_used(db: Session, order_id: UUID) -> VoucherRedemption | None:
    """After confirmed payment/COD collection only. Honors the HELD snapshot."""
    db.execute(text("SELECT id FROM orders WHERE id=:id FOR UPDATE"), {"id": order_id})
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
    if redemption.state == "RELEASED":
        fail("REDEMPTION_CONFLICT", "Không thể chốt lượt đã hoàn.")
    if redemption.state == "HELD":
        redemption.state, redemption.used_at, voucher.status = "USED", now(), "USED"
        db.flush()
    return redemption


def release_voucher_redemption(db: Session, order_id: UUID) -> VoucherRedemption | None:
    """Caller proves cancellation/provider reconciliation is safe before calling."""
    db.execute(text("SELECT id FROM orders WHERE id=:id FOR UPDATE"), {"id": order_id})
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
    if redemption.state == "USED":
        fail("VOUCHER_USED", "Không tự hoàn voucher đã chốt.")
    if redemption.state == "HELD":
        redemption.state, redemption.released_at = "RELEASED", now()
        voucher.status = "AVAILABLE" if voucher.expires_at > now() else "EXPIRED"
        db.flush()
    return redemption


def release_page(
    db: Session,
    user: User,
    channel: Channel | None,
    status: ReleaseStatus | None,
    program_id: UUID | None,
    page: int,
    page_size: int,
) -> dict:
    query = select(VoucherRelease)
    if not user.admin:
        query = query.where(VoucherRelease.assigned_staff_id == user.id)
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
    total = db.scalar(select(func.count()).select_from(query.subquery()))
    rows = db.scalars(
        query.order_by(VoucherRelease.created_at.desc(), VoucherRelease.id)
        .offset((page - 1) * page_size)
        .limit(page_size)
    )
    return {
        "items": [
            release_dto(db, r, staff=not user.admin, details=False) for r in rows
        ],
        "total": total,
        "page": page,
        "page_size": page_size,
    }


def program_page(
    db: Session, archived: bool | None, q: str, page: int, page_size: int
) -> dict:
    query = select(VoucherProgram)
    if archived is not None:
        query = query.where(
            VoucherProgram.archived_at.is_not(None)
            if archived
            else VoucherProgram.archived_at.is_(None)
        )
    if q:
        query = query.where(VoucherProgram.name.icontains(q, autoescape=True))
    total = db.scalar(select(func.count()).select_from(query.subquery()))
    rows = db.scalars(
        query.order_by(VoucherProgram.created_at.desc(), VoucherProgram.id)
        .offset((page - 1) * page_size)
        .limit(page_size)
    )
    return {
        "items": [ProgramDTO.model_validate(r) for r in rows],
        "total": total,
        "page": page,
        "page_size": page_size,
    }


def list_promotions(db: Session, user: User | None) -> list[PromotionDTO]:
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
    return [promotion_dto(db, r, user) for r in rows]


def list_wallet(
    db: Session, user: User, status: VoucherStatus | None
) -> list[WalletVoucherDTO]:
    rows = db.scalars(select(UserVoucher).where(UserVoucher.customer_id == user.id))
    items = [wallet_dto(db, row) for row in rows]
    return sorted(
        (r for r in items if status is None or r.status == status),
        key=lambda r: (r.status != "AVAILABLE", r.expires_at, str(r.id)),
    )
