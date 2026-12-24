from fastapi import APIRouter, Depends, Request
from sqlalchemy.orm import Session

from app.core.customer_mutation import customer_mutation
from app.core.security import hash_token
from app.db.session import get_db
from app.integrations.oauth.client import OAuthProvider
from app.modules.auth import challenges, service
from app.modules.auth.dependencies import get_current_user
from app.modules.auth.schemas import AuthMessage, ChangePasswordRequest, OtpRequest
from app.modules.users.models import User
from app.modules.users.schemas import UserMe

router = APIRouter(
    prefix="/api/v1/me", tags=["account"], dependencies=[Depends(customer_mutation)]
)


def _session_hash(request: Request) -> str:
    return hash_token(request.cookies[request.app.state.settings.session_cookie_name])


def _locked_user(
    request: Request,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> User:
    return challenges.locked_account(db, user.id, _session_hash(request))


@router.delete("/social/{provider}", operation_id="unlinkSocial")
def unlink_social(
    provider: OAuthProvider,
    user: User = Depends(_locked_user),
    db: Session = Depends(get_db),
) -> UserMe:
    return service.unlink(db, user, provider)


@router.post("/password/send-otp", operation_id="sendPasswordOtp")
def send_password_otp(
    request: Request, user: User = Depends(_locked_user), db: Session = Depends(get_db)
) -> AuthMessage:
    challenges.send_account_otp(db, request.app.state.settings, user, challenges.CHANGE)
    return AuthMessage(message="Đã gửi mã OTP. Mã có hiệu lực trong 5 phút.")


@router.post("/password", operation_id="changePassword")
def change_password(
    payload: ChangePasswordRequest,
    request: Request,
    user: User = Depends(_locked_user),
    db: Session = Depends(get_db),
) -> UserMe:
    return challenges.change_password(db, user, _session_hash(request), payload)


@router.post("/email/verification", operation_id="sendEmailVerification")
def send_verification(
    request: Request, user: User = Depends(_locked_user), db: Session = Depends(get_db)
) -> AuthMessage:
    challenges.send_account_otp(db, request.app.state.settings, user, challenges.VERIFY)
    return AuthMessage(message="Đã gửi mã xác minh. Mã có hiệu lực trong 5 phút.")


@router.post("/email/verify", operation_id="verifyEmail")
def verify_email(
    payload: OtpRequest,
    user: User = Depends(_locked_user),
    db: Session = Depends(get_db),
) -> UserMe:
    return challenges.verify_email(db, user, payload.otp_code)
