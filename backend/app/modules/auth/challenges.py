"""Short-lived email proofs for registration and account security."""

import hmac
import secrets
from datetime import UTC, datetime, timedelta
from uuid import UUID

from fastapi import BackgroundTasks, HTTPException
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.core.security import generate_token, hash_password, hash_token, verify_password
from app.integrations.mail import client as mail
from app.modules.auth import repository as repo
from app.modules.auth.schemas import ChangePasswordRequest, ResetPasswordRequest
from app.modules.users import repository as users
from app.modules.users import service as profiles
from app.modules.users.models import User
from app.modules.users.schemas import UserMe

REGISTER = "REGISTER_OTP"
CHANGE = "PASSWORD_CHANGE_OTP"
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


def locked_account(db: Session, owner: UUID, session_hash: str) -> User:
    user = repo.lock_user(db, owner)
    session = repo.get_active_session(db, session_hash)
    if user is None or session is None or session.owner != owner:
        raise HTTPException(401, "Phiên đăng nhập đã hết hạn.")
    if users.is_user_suspended(db, owner):
        raise HTTPException(403, "Tài khoản đang bị khóa.")
    return user


def _otp_hash(kind: str, email: str, code: str) -> str:
    prefix = "register" if kind == REGISTER else kind
    return hash_token(f"{prefix}:{email}:{code}")


def _reserve(
    db: Session, kind: str, email: str, owner: UUID | None = None
) -> tuple[str, str]:
    repo.lock_email(db, kind, email)
    if kind == REGISTER and users.get_user_by_email(db, email):
        raise HTTPException(409, "Email đã được sử dụng.")
    now = datetime.now(UTC)
    ttl = RESET_TTL if kind == RESET else OTP_TTL
    # Expires minus the fixed TTL is the issue time, even after consumption.
    recent = repo.email_challenges(db, kind, email, now + ttl - timedelta(hours=1))
    if recent:
        retry_at = recent[0].expires - ttl + timedelta(seconds=60)
        if len(recent) >= 5:
            retry_at = max(retry_at, recent[4].expires - ttl + timedelta(hours=1))
        if retry_at > now:
            wait = int((retry_at - now).total_seconds()) + 1
            raise HTTPException(
                429,
                f"Vui lòng chờ {wait} giây trước khi gửi lại.",
                headers={"Retry-After": str(wait)},
            )
        for old in recent:
            if old.used_at is None:
                old.used_at = now

    if kind == RESET:
        proof = generate_token()
        digest = hash_token(proof)
    else:
        # token_hash is unique across historical rows. Never reissue an old code.
        for _ in range(10):
            proof = f"{secrets.randbelow(1_000_000):06d}"
            digest = _otp_hash(kind, email, proof)
            if not repo.token_exists(db, digest):
                break
        else:
            raise HTTPException(503, "Chưa thể tạo mã. Vui lòng thử lại sau.")

    challenge = repo.create_challenge(
        db,
        kind=kind,
        token_hash=digest,
        user_id=owner,
        expires=now + ttl,
        context={"email": email, "attempts": 0},
    )
    mail_id = str(challenge.id)
    db.commit()
    return proof, mail_id


def send_otp(
    db: Session, settings: Settings, kind: str, email: str, owner: UUID | None = None
) -> None:
    email = profiles.normalize_email(email)
    code, mail_id = _reserve(db, kind, email, owner)
    accepted = mail.send_mail(
        settings,
        recipient=email,
        event=VERIFY if kind == REGISTER else kind,
        outbox_id=mail_id,
        data={"otp_code": code, "expires_minutes": 5},
    )
    if not accepted:
        raise HTTPException(
            503,
            "Chưa xác nhận được việc gửi mã. Kiểm tra email hoặc thử lại sau 60 giây.",
        )


def consume_otp(
    db: Session, kind: str, email: str, code: str, owner: UUID | None = None
) -> None:
    repo.lock_email(db, kind, email)
    proofs = repo.email_challenges(db, kind, email, datetime.now(UTC))
    if not proofs or proofs[0].used_at or proofs[0].user_id != owner:
        raise HTTPException(400, INVALID_CODE)
    challenge = proofs[0]
    now = datetime.now(UTC)
    if challenge.expires <= now:
        raise HTTPException(400, INVALID_CODE)
    if not hmac.compare_digest(challenge.token_hash, _otp_hash(kind, email, code)):
        context = challenge.context or {}
        attempts = int(context.get("attempts", 0)) + 1
        challenge.context = {**context, "attempts": attempts}
        if attempts >= 5:
            challenge.used_at = now
        # Keep failed attempts even though the request returns an error.
        db.commit()
        raise HTTPException(400, INVALID_CODE)
    challenge.used_at = now


def send_account_otp(db: Session, settings: Settings, user: User, kind: str) -> None:
    if not user.email:
        raise HTTPException(400, "Vui lòng cập nhật email trong hồ sơ.")
    if kind == CHANGE and not user.verified:
        raise HTTPException(400, "Cần xác minh email trước khi đặt mật khẩu.")
    if kind == VERIFY and user.verified:
        raise HTTPException(409, "Email đã được xác minh.")
    send_otp(db, settings, kind, user.email, user.id)


def verify_email(db: Session, user: User, code: str) -> UserMe:
    if not user.email or user.verified:
        raise HTTPException(400, "Không có email cần xác minh.")
    consume_otp(db, VERIFY, profiles.normalize_email(user.email), code, user.id)
    user.verified = True
    db.commit()
    return profiles.get_me(db, user)


def change_password(
    db: Session, user: User, session_hash: str, payload: ChangePasswordRequest
) -> UserMe:
    check_password(payload.new_password, payload.confirm_password)
    if not user.email or not user.verified:
        raise HTTPException(400, "Cần xác minh email trước khi đặt mật khẩu.")
    username = user.username
    if user.password is not None:
        if payload.new_username is not None:
            raise HTTPException(
                422, "Chỉ được chọn tên đăng nhập khi thiết lập mật khẩu lần đầu."
            )
        if not payload.current_password or not verify_password(
            payload.current_password, user.password
        ):
            raise HTTPException(400, "Mật khẩu hiện tại không đúng.")
    elif payload.new_username is not None:
        username = profiles.normalize_username(payload.new_username)
        existing = users.get_user_by_username(db, username)
        if existing and existing.id != user.id:
            raise HTTPException(409, "Tên đăng nhập đã tồn tại.")
    consume_otp(
        db, CHANGE, profiles.normalize_email(user.email), payload.otp_code, user.id
    )
    try:
        user.username = username
        user.password = hash_password(payload.new_password)
        repo.revoke_sessions(db, user.id, keep=session_hash)
        repo.cancel_password_challenges(db, user.id)
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "Tên đăng nhập đã tồn tại.") from None
    return profiles.get_me(db, user)


def forgot_password(
    db: Session, settings: Settings, email: str, tasks: BackgroundTasks
) -> None:
    try:
        email = profiles.normalize_email(email)
    except HTTPException:
        return
    account = users.get_user_by_email(db, email)
    if account is None:
        return
    user = repo.lock_user(db, account.id)
    if (
        not user
        or (user.email or "").lower() != email
        or users.is_user_suspended(db, user.id)
    ):
        return
    try:
        token, mail_id = _reserve(db, RESET, email, user.id)
    except HTTPException as error:
        if error.status_code == 429:
            return
        raise
    # Never construct a reset URL from Host, Origin or a client-supplied return path.
    url = f"https://veloaxis.liems.io.vn/reset-password?token={token}"
    tasks.add_task(
        mail.send_mail,
        settings,
        recipient=email,
        event=RESET,
        outbox_id=mail_id,
        data={"reset_url": url, "expires_minutes": 15},
    )


def reset_password(db: Session, payload: ResetPasswordRequest) -> None:
    check_password(payload.new_password, payload.confirm_password)
    digest = hash_token(payload.token)
    owner = repo.challenge_owner(db, RESET, digest)
    user = repo.lock_user(db, owner) if owner else None
    if user is None or not user.email or users.is_user_suspended(db, user.id):
        raise HTTPException(400, INVALID_LINK)
    challenge = repo.consume_challenge(db, kind=RESET, token_hash=digest)
    if (
        not challenge
        or challenge.user_id != user.id
        or (challenge.context or {}).get("email") != user.email.lower()
    ):
        raise HTTPException(400, INVALID_LINK)
    user.password = hash_password(payload.new_password)
    user.verified = True
    repo.revoke_sessions(db, user.id)
    repo.cancel_password_challenges(db, user.id)
    db.commit()
