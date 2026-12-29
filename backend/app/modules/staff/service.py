"""Staff lifecycle service (G02 internal_accounts, G03 staff_invitations)."""

from __future__ import annotations

from datetime import UTC, datetime, timedelta
from uuid import UUID

from fastapi import HTTPException
from sqlalchemy import func, or_, select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.common.pagination import offset_for
from app.core.config import Settings
from app.core.security import generate_token, hash_password, hash_token
from app.modules.audit.models import record_audit
from app.modules.auth import challenges
from app.modules.auth import repository as auth_repo
from app.modules.notifications import service as notif_service
from app.modules.orders.models import Order, OrderAssignment
from app.modules.staff.schemas import (
    ActivateStaffRequest,
    CreateStaffRequest,
    StaffDTO,
    StaffPageDTO,
    UpdateStaffStatusRequest,
)
from app.modules.users import repository as user_repo
from app.modules.users import service as users_service
from app.modules.users.models import InternalAccount, StaffInvitation
from app.modules.vouchers.models import VoucherRelease

INVITE_TTL = timedelta(hours=48)


def to_dto(
    db: Session, account: InternalAccount, *, raw_token: str | None = None
) -> StaffDTO:
    inv = db.scalars(
        select(StaffInvitation)
        .where(StaffInvitation.staff_account_id == account.id)
        .order_by(StaffInvitation.created_at.desc(), StaffInvitation.id.desc())
    ).first()
    state = None
    if inv:
        if inv.activated_at:
            state = "ACTIVATED"
        elif inv.revoked_at:
            state = "REVOKED"
        else:
            state = "EXPIRED" if inv.expires_at <= datetime.now(UTC) else "PENDING"
    return StaffDTO(
        id=account.id,
        employee_code=account.employee_code,
        user_code=account.employee_code,
        username=account.username,
        full_name=account.full_name,
        email=account.email,
        phone=account.phone,
        role=account.role_code,  # type: ignore[arg-type]
        status=account.status,  # type: ignore[arg-type]
        version=account.version,
        invitation_expires_at=(
            inv.expires_at if state in {"PENDING", "EXPIRED"} else None
        ),
        invitation_status=state,  # type: ignore[arg-type]
        activation_token_preview=raw_token,
        created_at=account.created_at,
    )


def list_staff(
    db: Session,
    *,
    q: str = "",
    status: str | None = None,
    page: int = 1,
    page_size: int = 20,
) -> StaffPageDTO:
    stmt = select(InternalAccount).where(InternalAccount.role_code == "STAFF")
    if status:
        stmt = stmt.where(InternalAccount.status == status.upper())
    if q.strip():
        like = f"%{q.strip()}%"
        stmt = stmt.where(
            or_(
                InternalAccount.employee_code.ilike(like),
                InternalAccount.username.ilike(like),
                InternalAccount.full_name.ilike(like),
                InternalAccount.email.ilike(like),
            )
        )
    total = int(db.scalar(select(func.count()).select_from(stmt.subquery())) or 0)
    sliced = list(
        db.scalars(
            stmt.order_by(InternalAccount.created_at.desc(), InternalAccount.id.desc())
            .offset(offset_for(page, page_size))
            .limit(page_size)
        )
    )
    return StaffPageDTO(
        items=[to_dto(db, u) for u in sliced],
        page=page,
        page_size=page_size,
        total=total,
    )


def get_staff(db: Session, staff_id: UUID) -> StaffDTO:
    staff = db.get(InternalAccount, staff_id)
    if staff is None or staff.role_code != "STAFF":
        raise HTTPException(404, "Không tìm thấy tài khoản nhân viên.")
    return to_dto(db, staff)


def create_staff(
    db: Session,
    *,
    admin: InternalAccount,
    payload: CreateStaffRequest,
    settings: Settings,
) -> StaffDTO:
    username = users_service.normalize_username(payload.username)
    email = users_service.normalize_email(payload.email)
    full_name = users_service.normalize_full_name(payload.full_name)
    if user_repo.get_internal_by_username(db, username) is not None:
        raise HTTPException(409, "Tên đăng nhập đã tồn tại trong nhóm nội bộ.")
    if user_repo.get_internal_by_email(db, email) is not None:
        raise HTTPException(409, "Email đã được sử dụng bởi tài khoản nội bộ khác.")

    now = datetime.now(UTC)
    raw_token = generate_token(32)
    try:
        staff = user_repo.create_internal_account(
            db,
            role_code="STAFF",
            created_by=admin.id,
            username=username,
            email=email,
            full_name=full_name,
            password_hash=None,
            phone=payload.phone,
            status="INVITED",
            verified=False,
        )
        inv = StaffInvitation(
            staff_account_id=staff.id,
            invited_by=admin.id,
            recipient_email=email,
            token_hash=hash_token(raw_token),
            expires_at=now + INVITE_TTL,
            created_at=now,
        )
        db.add(inv)
        db.flush()

        notif_service.enqueue_email(
            db,
            settings=settings,
            event_type="STAFF_INVITED",
            dedup_key=f"staff_invite:{inv.id}",
            recipient=email,
            payload={
                "username": username,
                "full_name": full_name,
                "employee_code": staff.employee_code,
                "activation_url": f"{settings.backoffice_url}/staff/activate?token={raw_token}",
                "expires_hours": 48,
            },
            invitation_id=inv.id,
        )
        record_audit(
            db,
            actor_type="INTERNAL",
            internal_account_id=admin.id,
            actor_role=admin.role_code,
            action="STAFF_INVITED",
            entity_type="INTERNAL_ACCOUNT",
            entity_id=str(staff.id),
            changes={
                "employee_code": staff.employee_code,
                "username": username,
                "email": email,
            },
        )
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            409, "Tên đăng nhập hoặc email đã tồn tại trong nhóm nội bộ."
        ) from None

    db.refresh(staff)
    return to_dto(
        db,
        staff,
        raw_token=raw_token if settings.app_env in {"dev", "test"} else None,
    )


def resend_staff_invitation(
    db: Session,
    *,
    admin: InternalAccount,
    staff_id: UUID,
    settings: Settings,
) -> StaffDTO:
    staff = auth_repo.lock_internal_account(db, staff_id)
    if staff is None or staff.role_code != "STAFF":
        raise HTTPException(404, "Không tìm thấy tài khoản nhân viên.")
    if staff.status != "INVITED":
        raise HTTPException(
            409, "Chỉ gửi lại lời mời cho tài khoản đang chờ kích hoạt."
        )

    now = datetime.now(UTC)
    old_inv_ids = list(
        db.scalars(
            select(StaffInvitation.id).where(
                StaffInvitation.staff_account_id == staff.id,
                StaffInvitation.activated_at.is_(None),
                StaffInvitation.revoked_at.is_(None),
            )
        )
    )
    if old_inv_ids:
        db.execute(
            update(StaffInvitation)
            .where(StaffInvitation.id.in_(old_inv_ids))
            .values(revoked_at=now)
        )
        notif_service.cancel_pending_invitation_emails(db, old_inv_ids, now=now)

    raw_token = generate_token(32)
    inv = StaffInvitation(
        staff_account_id=staff.id,
        invited_by=admin.id,
        recipient_email=staff.email,
        token_hash=hash_token(raw_token),
        expires_at=now + INVITE_TTL,
        created_at=now,
    )
    db.add(inv)
    db.flush()

    notif_service.enqueue_email(
        db,
        settings=settings,
        event_type="STAFF_INVITED",
        dedup_key=f"staff_invite:{inv.id}",
        recipient=staff.email,
        payload={
            "username": staff.username,
            "full_name": staff.full_name,
            "employee_code": staff.employee_code,
            "activation_url": f"{settings.backoffice_url}/staff/activate?token={raw_token}",
            "expires_hours": 48,
        },
        invitation_id=inv.id,
    )
    record_audit(
        db,
        actor_type="INTERNAL",
        internal_account_id=admin.id,
        actor_role=admin.role_code,
        action="STAFF_INVITATION_RESENT",
        entity_type="INTERNAL_ACCOUNT",
        entity_id=str(staff.id),
        changes={"invitation_id": str(inv.id)},
    )
    db.commit()
    return to_dto(
        db,
        staff,
        raw_token=raw_token if settings.app_env in {"dev", "test"} else None,
    )


def update_staff_status(
    db: Session,
    *,
    admin: InternalAccount,
    staff_id: UUID,
    payload: UpdateStaffStatusRequest,
) -> StaffDTO:
    # FOR NO KEY UPDATE: vẫn chặn phân công đồng thời (FOR SHARE), nhưng không chặn
    # nhân viên đang giữ đơn hoặc đợt voucher ghi lịch sử tham chiếu tới mình (FK).
    staff = db.scalar(
        select(InternalAccount)
        .where(InternalAccount.id == staff_id)
        .with_for_update(key_share=True)
        .execution_options(populate_existing=True)
    )
    if staff is None or staff.role_code != "STAFF":
        raise HTTPException(404, "Không tìm thấy tài khoản nhân viên.")
    if staff.version != payload.version:
        raise HTTPException(409, "VERSION_CONFLICT")
    if payload.status == "ACTIVE" and (
        staff.password_hash is None or staff.email_verified_at is None
    ):
        raise HTTPException(
            409, "Nhân viên chưa kích hoạt tài khoản, không thể mở hoạt động trực tiếp."
        )
    if staff.status == "REVOKED" and payload.status != "REVOKED":
        raise HTTPException(409, "Tài khoản đã thu hồi không thể khôi phục.")

    old_status = staff.status
    now = datetime.now(UTC)
    staff.status = payload.status
    staff.version += 1
    staff.updated_at = now

    if payload.status in {"SUSPENDED", "REVOKED"}:
        auth_repo.revoke_internal_sessions(db, staff.id)
        auth_repo.revoke_internal_challenges(db, staff.id)
        db.execute(
            update(StaffInvitation)
            .where(
                StaffInvitation.staff_account_id == staff.id,
                StaffInvitation.activated_at.is_(None),
                StaffInvitation.revoked_at.is_(None),
            )
            .values(revoked_at=now)
        )
        open_orders = list(
            db.scalars(
                select(Order)
                .where(
                    Order.assigned_staff_id == staff.id,
                    Order.status.in_(
                        ["PENDING_PAYMENT", "CONFIRMED", "PREPARING", "SHIPPING"]
                    ),
                )
                .order_by(Order.id)
                .with_for_update()
                .execution_options(populate_existing=True)
            )
        )
        for order in open_orders:
            order.assigned_staff_id = None
            order.version += 1
            order.updated_at = now
            db.add(
                OrderAssignment(
                    order_id=order.id,
                    from_staff_id=staff.id,
                    to_staff_id=None,
                    assigned_by=admin.id,
                    reason=f"Tự động gỡ phân công: {payload.reason}",
                    created_at=now,
                )
            )
        assigned_releases = list(
            db.scalars(
                select(VoucherRelease)
                .where(
                    VoucherRelease.assigned_staff_id == staff.id,
                    VoucherRelease.status.in_(
                        ["DRAFT", "SCHEDULED", "ACTIVE", "PAUSED"]
                    ),
                )
                .order_by(VoucherRelease.id)
                .with_for_update()
                .execution_options(populate_existing=True)
            )
        )
        for rel in assigned_releases:
            rel.assigned_staff_id = None
            rel.version += 1
            rel.updated_at = now
            record_audit(
                db,
                actor_type="INTERNAL",
                internal_account_id=admin.id,
                actor_role=admin.role_code,
                action="VOUCHER_RELEASE_UNASSIGNED",
                entity_type="VOUCHER_RELEASE",
                entity_id=str(rel.id),
                changes={"from_staff_id": str(staff.id), "to_staff_id": None},
                reason=payload.reason,
            )

    record_audit(
        db,
        actor_type="INTERNAL",
        internal_account_id=admin.id,
        actor_role=admin.role_code,
        action="STAFF_STATUS_CHANGED",
        entity_type="INTERNAL_ACCOUNT",
        entity_id=str(staff.id),
        changes={"from_status": old_status, "to_status": payload.status},
        reason=payload.reason,
    )
    db.commit()
    return to_dto(db, staff)


def activate_staff(db: Session, payload: ActivateStaffRequest) -> None:
    challenges.check_password(payload.password, payload.confirm_password)
    now = datetime.now(UTC)
    inv = db.scalars(
        select(StaffInvitation)
        .where(
            StaffInvitation.token_hash == hash_token(payload.token),
            StaffInvitation.activated_at.is_(None),
            StaffInvitation.revoked_at.is_(None),
            StaffInvitation.expires_at > now,
        )
        .with_for_update()
    ).first()
    if inv is None:
        raise HTTPException(400, "Liên kết kích hoạt không hợp lệ hoặc đã hết hạn.")

    staff = auth_repo.lock_internal_account(db, inv.staff_account_id)
    if (
        staff is None
        or staff.role_code != "STAFF"
        or staff.status != "INVITED"
        or staff.email.lower() != inv.recipient_email.lower()
    ):
        raise HTTPException(
            400, "Tài khoản nhân viên không hợp lệ hoặc email nhận không khớp."
        )

    inv.activated_at = now
    staff.password_hash = hash_password(payload.password)
    staff.email_verified_at = now
    staff.status = "ACTIVE"
    staff.version += 1
    staff.updated_at = now
    record_audit(
        db,
        actor_type="INTERNAL",
        internal_account_id=staff.id,
        actor_role=staff.role_code,
        action="STAFF_ACTIVATED",
        entity_type="INTERNAL_ACCOUNT",
        entity_id=str(staff.id),
        changes={"invitation_id": str(inv.id)},
    )
    db.commit()
