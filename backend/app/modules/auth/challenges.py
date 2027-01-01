"""Short-lived email proofs strictly separated between Customer (A04) and Internal (G05) (ERD v7)."""

from __future__ import annotations

import hmac
import secrets
from datetime import UTC, datetime, timedelta
from uuid import UUID

from fastapi import BackgroundTasks, HTTPException
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, sessionmaker

from app.core.config import Settings
from app.core.security import generate_token, hash_password, hash_token, verify_password
from app.modules.audit.models import record_audit
from app.modules.auth import repository as repo
from app.modules.auth.schemas import ChangePasswordRequest, ResetPasswordRequest
from app.modules.notifications import service as notif_service
from app.modules.notifications.models import EmailOutbox
from app.modules.users import repository as users
from app.modules.users import service as profiles
from app.modules.users.models import Customer, InternalAccount
from app.modules.users.schemas import InternalMe, UserMe

REGISTER = "REGISTER_OTP"
CHANGE = "PASSWORD_CHANGE"
RESET = "PASSWORD_RESET"
VERIFY = "EMAIL_VERIFY"
OTP_TTL = timedelta(minutes=5)
RESET_TTL = timedelta(minutes=15)
INVALID_CODE = (
    "Mã OTP không đúng hoặc đã hết hạn. Vui lòng kiểm tra hoặc yêu cầu mã mới."
)
INVALID_LINK = "Liên kết không hợp lệ hoặc đã hết hạn. Vui lòng yêu cầu liên kết mới."


def check_password(password: str, confirm: str) -> None:
    if not password.strip() or len(password) < 8:
        raise HTTPException(422, "Mật khẩu phải có ít nhất 8 ký tự.")
    if password != confirm:
        raise HTTPException(422, "Mật khẩu nhập lại không khớp.")


def locked_customer_account(db: Session, owner: UUID, session_hash: str) -> Customer:
    customer = repo.lock_customer(db, owner)
    session = repo.get_active_customer_session(db, session_hash, lock=True)
    if customer is None or session is None or session.customer_id != owner:
        raise HTTPException(401, "Phiên khách hàng đã hết hạn.")
    if customer.status != "ACTIVE":
        raise HTTPException(403, "Tài khoản khách hàng đang bị khóa hoặc đã thu hồi.")
    return customer


def locked_internal_account(
    db: Session, account_id: UUID, session_hash: str
) -> InternalAccount:
    # no_autoflush: chưa ghi last_used_at của phiên khi còn chờ khóa tài khoản.
    with db.no_autoflush:
        account = repo.lock_internal_account(db, account_id)
        session = repo.get_active_internal_session(db, session_hash)
    if account is None or session is None or session.internal_account_id != account_id:
        raise HTTPException(401, "Phiên nội bộ đã hết hạn.")
    if account.status != "ACTIVE":
        raise HTTPException(403, "Tài khoản nội bộ chưa kích hoạt hoặc đang bị khóa.")
    return account


def _otp_hash(scope: str, kind: str, email: str, code: str) -> str:
    prefix = "register" if kind == REGISTER else kind
    return hash_token(f"{scope}:{prefix}:{email}:{code}")


def _reserve_customer(
    db: Session, kind: str, email: str, customer_id: UUID | None = None
) -> tuple[str, UUID]:
    repo.lock_email(db, "customer", kind, email)
    if kind == REGISTER and users.get_customer_by_email(db, email):
        raise HTTPException(409, "Email đã được sử dụng trong nhóm khách hàng.")
    now = datetime.now(UTC)
    ttl = RESET_TTL if kind == RESET else OTP_TTL
    recent = repo.customer_email_challenges(
        db, kind, email, now + ttl - timedelta(hours=1)
    )
    if recent:
        retry_at = recent[0].expires_at - ttl + timedelta(seconds=60)
        if len(recent) >= 5:
            retry_at = max(retry_at, recent[4].expires_at - ttl + timedelta(hours=1))
        if retry_at > now:
            wait = int((retry_at - now).total_seconds()) + 1
            raise HTTPException(
                429,
                f"Vui lòng chờ {wait} giây trước khi gửi lại.",
                headers={"Retry-After": str(wait)},
            )
        for old in recent:
            if old.consumed_at is None and old.revoked_at is None:
                old.revoked_at = now

    if kind == RESET:
        proof = generate_token()
        digest = hash_token(proof)
    else:
        for _ in range(10):
            proof = f"{secrets.randbelow(1_000_000):06d}"
            digest = _otp_hash("customer", kind, email, proof)
            if not repo.customer_token_exists(db, digest):
                break
        else:
            raise HTTPException(503, "Chưa thể tạo mã. Vui lòng thử lại sau.")

    challenge = repo.create_customer_challenge(
        db,
        kind=kind,
        token_hash=digest,
        customer_id=customer_id,
        target_email=email,
        expires=now + ttl,
        context={"email": email},
    )
    db.commit()
    return proof, challenge.id


def send_customer_otp(
    db: Session,
    settings: Settings,
    kind: str,
    email: str,
    customer_id: UUID | None = None,
) -> None:
    email = profiles.normalize_email(email)
    code, challenge_id = _reserve_customer(db, kind, email, customer_id)
    mail_event = (
        "PASSWORD_CHANGE_OTP"
        if kind == CHANGE
        else (VERIFY if kind == REGISTER else kind)
    )
    outbox = notif_service.enqueue_email(
        db,
        settings=settings,
        event_type=mail_event,
        dedup_key=f"customer_challenge:{challenge_id}",
        recipient=email,
        payload={"otp_code": code, "expires_minutes": 5},
        customer_challenge_id=challenge_id,
    )
    accepted = notif_service.dispatch_outbox_entry(db, settings, outbox)
    db.commit()
    if not accepted:
        raise HTTPException(
            503,
            "Chưa xác nhận được việc gửi mã. Kiểm tra email hoặc thử lại sau 60 giây.",
        )


def consume_customer_otp(
    db: Session, kind: str, email: str, code: str, customer_id: UUID | None = None
) -> None:
    repo.lock_email(db, "customer", kind, email)
    proofs = repo.customer_email_challenges(db, kind, email, datetime.now(UTC))
    if (
        not proofs
        or proofs[0].consumed_at
        or proofs[0].revoked_at
        or proofs[0].customer_id != customer_id
    ):
        raise HTTPException(400, INVALID_CODE)
    challenge = proofs[0]
    now = datetime.now(UTC)
    if challenge.expires_at <= now:
        raise HTTPException(400, INVALID_CODE)
    if not hmac.compare_digest(
        challenge.token_hash, _otp_hash("customer", kind, email, code)
    ):
        challenge.failed_attempts += 1
        if challenge.failed_attempts >= 5:
            challenge.revoked_at = now
        db.commit()
        raise HTTPException(400, INVALID_CODE)
    challenge.consumed_at = now


def send_account_otp(
    db: Session, settings: Settings, customer: Customer, kind: str
) -> None:
    if not customer.email:
        raise HTTPException(400, "Vui lòng cập nhật email trong hồ sơ.")
    verified = customer.email_verified_at is not None
    if kind == CHANGE and not verified:
        raise HTTPException(400, "Cần xác minh email trước khi đặt mật khẩu.")
    if kind == VERIFY and verified:
        raise HTTPException(409, "Email đã được xác minh.")
    send_customer_otp(db, settings, kind, customer.email, customer.id)


def verify_customer_email(db: Session, customer: Customer, code: str) -> UserMe:
    if not customer.email or customer.email_verified_at is not None:
        raise HTTPException(400, "Không có email cần xác minh.")
    consume_customer_otp(
        db, VERIFY, profiles.normalize_email(customer.email), code, customer.id
    )
    now = datetime.now(UTC)
    customer.email_verified_at = now
    customer.updated_at = now
    db.commit()
    return profiles.get_me(db, customer)


def change_customer_password(
    db: Session, customer: Customer, session_hash: str, payload: ChangePasswordRequest
) -> UserMe:
    check_password(payload.new_password, payload.confirm_password)
    if not customer.email or customer.email_verified_at is None:
        raise HTTPException(400, "Cần xác minh email trước khi đặt mật khẩu.")
    username = customer.username
    if customer.password_hash is not None:
        if payload.new_username is not None:
            raise HTTPException(
                422, "Chỉ được chọn tên đăng nhập khi thiết lập mật khẩu lần đầu."
            )
        if not payload.current_password or not verify_password(
            payload.current_password, customer.password_hash
        ):
            raise HTTPException(400, "Mật khẩu hiện tại không đúng.")
    elif payload.new_username is not None:
        username = profiles.normalize_username(payload.new_username)
        existing = users.get_customer_by_username(db, username)
        if existing and existing.id != customer.id:
            raise HTTPException(409, "Tên đăng nhập đã tồn tại.")
    consume_customer_otp(
        db,
        CHANGE,
        profiles.normalize_email(customer.email),
        payload.otp_code,
        customer.id,
    )
    try:
        customer.username = username
        customer.password_hash = hash_password(payload.new_password)
        customer.version += 1
        customer.updated_at = datetime.now(UTC)
        repo.revoke_customer_sessions(db, customer.id, keep=session_hash)
        repo.cancel_customer_password_challenges(db, customer.id)
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "Tên đăng nhập đã tồn tại.") from None
    return profiles.get_me(db, customer)


def _send_reset_mail_task(settings: Settings, factory, entry_id: UUID) -> None:
    with factory() as db:
        row = db.get(EmailOutbox, entry_id)
        if row:
            notif_service.dispatch_outbox_entry(db, settings, row)


def forgot_customer_password(
    db: Session, settings: Settings, email: str, tasks: BackgroundTasks
) -> str | None:
    """Strictly looks up A01 customers and creates A04 + D03(customer_challenge_id)."""
    try:
        email = profiles.normalize_email(email)
    except HTTPException:
        return None
    account = users.get_customer_by_email(db, email)
    if account is None:
        return None
    customer = repo.lock_customer(db, account.id)
    if (
        not customer
        or (customer.email or "").lower() != email
        or customer.status != "ACTIVE"
    ):
        return None
    try:
        token, challenge_id = _reserve_customer(db, RESET, email, customer.id)
    except HTTPException as error:
        if error.status_code == 429:
            return None
        raise
    base_web = (settings.public_web_url or "https://veloaxis.liems.io.vn").rstrip("/")
    url = f"{base_web}/reset-password?token={token}"
    outbox = notif_service.enqueue_email(
        db,
        settings=settings,
        event_type=RESET,
        dedup_key=f"customer_reset:{challenge_id}",
        recipient=email,
        payload={"reset_url": url, "expires_minutes": 15},
        customer_challenge_id=challenge_id,
    )
    entry_id = outbox.id
    db.commit()
    tasks.add_task(
        _send_reset_mail_task, settings, sessionmaker(db.get_bind()), entry_id
    )
    return token if settings.app_env in {"dev", "test"} else None


def reset_customer_password(db: Session, payload: ResetPasswordRequest) -> None:
    """Strictly consumes A04 customer_challenges and updates A01 + revokes A03."""
    check_password(payload.new_password, payload.confirm_password)
    digest = hash_token(payload.token)
    owner = repo.customer_challenge_owner(db, RESET, digest)
    customer = repo.lock_customer(db, owner) if owner else None
    if customer is None or not customer.email or customer.status != "ACTIVE":
        raise HTTPException(400, INVALID_LINK)
    challenge = repo.consume_customer_challenge(db, kind=RESET, token_hash=digest)
    if (
        not challenge
        or challenge.customer_id != customer.id
        or (challenge.target_email or "").lower() != customer.email.lower()
    ):
        raise HTTPException(400, INVALID_LINK)
    now = datetime.now(UTC)
    customer.password_hash = hash_password(payload.new_password)
    if customer.email_verified_at is None:
        customer.email_verified_at = now
    customer.version += 1
    customer.updated_at = now
    repo.revoke_customer_sessions(db, customer.id)
    repo.cancel_customer_password_challenges(db, customer.id)
    record_audit(
        db,
        actor_type="CUSTOMER",
        customer_id=customer.id,
        action="CUSTOMER_PASSWORD_RESET",
        entity_type="CUSTOMER",
        entity_id=str(customer.id),
    )
    db.commit()


# ---------------------------------------------------------------------------
# Internal Challenges (G05) — strictly for ACTIVE internal accounts (never replaces G03!)
# ---------------------------------------------------------------------------
def forgot_internal_password(
    db: Session, settings: Settings, email: str, tasks: BackgroundTasks
) -> str | None:
    """Strictly looks up ACTIVE G02 internal_accounts (INVITED staff cannot bypass G03!)."""
    try:
        email = profiles.normalize_email(email)
    except HTTPException:
        return None
    account = users.get_internal_by_email(db, email)
    if account is None:
        return None
    locked = repo.lock_internal_account(db, account.id)
    # CRITICAL ERD-v7 rule 3.2 #5: INVITED staff cannot reset password to bypass G03!
    if (
        locked is None
        or locked.status != "ACTIVE"
        or locked.password_hash is None
        or locked.email.lower() != email
    ):
        return None

    repo.lock_email(db, "internal", RESET, email)
    now = datetime.now(UTC)
    recent = repo.internal_email_challenges(
        db, RESET, email, now + RESET_TTL - timedelta(hours=1)
    )
    if recent:
        retry_at = recent[0].expires_at - RESET_TTL + timedelta(seconds=60)
        if retry_at > now:
            return None
        for old in recent:
            if old.consumed_at is None and old.revoked_at is None:
                old.revoked_at = now

    token = generate_token()
    challenge = repo.create_internal_challenge(
        db,
        internal_account_id=locked.id,
        kind=RESET,
        token_hash=hash_token(token),
        target_email=email,
        expires=now + RESET_TTL,
        context={"email": email},
    )
    url = f"{settings.backoffice_url}/reset-password?token={token}"
    outbox = notif_service.enqueue_email(
        db,
        settings=settings,
        event_type=RESET,
        dedup_key=f"internal_reset:{challenge.id}",
        recipient=email,
        payload={"reset_url": url, "expires_minutes": 15},
        internal_challenge_id=challenge.id,
    )
    entry_id = outbox.id
    db.commit()
    tasks.add_task(
        _send_reset_mail_task, settings, sessionmaker(db.get_bind()), entry_id
    )
    return token if settings.app_env in {"dev", "test"} else None


def reset_internal_password(db: Session, payload: ResetPasswordRequest) -> None:
    """Strictly consumes G05 internal_challenges and updates ACTIVE G02 + revokes G04."""
    check_password(payload.new_password, payload.confirm_password)
    digest = hash_token(payload.token)
    owner = repo.internal_challenge_owner(db, RESET, digest)
    account = repo.lock_internal_account(db, owner) if owner else None
    if account is None or account.status != "ACTIVE":
        raise HTTPException(400, INVALID_LINK)
    challenge = repo.consume_internal_challenge(db, kind=RESET, token_hash=digest)
    if (
        not challenge
        or challenge.internal_account_id != account.id
        or (challenge.target_email or "").lower() != account.email.lower()
    ):
        raise HTTPException(400, INVALID_LINK)
    now = datetime.now(UTC)
    account.password_hash = hash_password(payload.new_password)
    account.version += 1
    account.updated_at = now
    repo.revoke_internal_sessions(db, account.id)
    repo.revoke_internal_challenges(db, account.id)
    record_audit(
        db,
        actor_type="INTERNAL",
        internal_account_id=account.id,
        actor_role=account.role_code,
        action="INTERNAL_PASSWORD_RESET",
        entity_type="INTERNAL_ACCOUNT",
        entity_id=str(account.id),
    )
    db.commit()


def change_internal_password(
    db: Session,
    account: InternalAccount,
    session_hash: str,
    current_password: str,
    new_password: str,
    confirm_password: str,
) -> InternalMe:
    check_password(new_password, confirm_password)
    if not account.password_hash or not verify_password(
        current_password, account.password_hash
    ):
        raise HTTPException(400, "Mật khẩu hiện tại không đúng.")
    now = datetime.now(UTC)
    account.password_hash = hash_password(new_password)
    account.version += 1
    account.updated_at = now
    repo.revoke_internal_sessions(db, account.id, keep=session_hash)
    repo.revoke_internal_challenges(db, account.id)
    record_audit(
        db,
        actor_type="INTERNAL",
        internal_account_id=account.id,
        actor_role=account.role_code,
        action="INTERNAL_PASSWORD_CHANGED",
        entity_type="INTERNAL_ACCOUNT",
        entity_id=str(account.id),
    )
    db.commit()
    return profiles.build_internal_me(account)
