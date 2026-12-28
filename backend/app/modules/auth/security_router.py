from fastapi import APIRouter, Depends, Request
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.core.customer_mutation import customer_mutation
from app.core.security import hash_token
from app.db.session import get_db
from app.integrations.oauth.client import OAuthProvider
from app.modules.auth import challenges, service
from app.modules.auth.dependencies import get_current_customer, get_current_internal
from app.modules.auth.schemas import AuthMessage, ChangePasswordRequest, OtpRequest
from app.modules.users.models import Customer, InternalAccount
from app.modules.users.schemas import InternalMe, UserMe

router = APIRouter(
    prefix="/api/v1", tags=["account"], dependencies=[Depends(customer_mutation)]
)


def _customer_session_hash(request: Request) -> str:
    return hash_token(request.cookies[request.app.state.settings.session_cookie_name])


def _internal_session_hash(request: Request) -> str:
    return hash_token(
        request.cookies[request.app.state.settings.internal_session_cookie_name]
    )


def _locked_customer(
    request: Request,
    customer: Customer = Depends(get_current_customer),
    db: Session = Depends(get_db),
) -> Customer:
    return challenges.locked_customer_account(
        db, customer.id, _customer_session_hash(request)
    )


def _locked_internal(
    request: Request,
    account: InternalAccount = Depends(get_current_internal),
    db: Session = Depends(get_db),
) -> InternalAccount:
    return challenges.locked_internal_account(
        db, account.id, _internal_session_hash(request)
    )


class InternalChangePasswordRequest(BaseModel):
    current_password: str = Field(min_length=1, max_length=128)
    new_password: str = Field(min_length=8, max_length=128)
    confirm_password: str = Field(min_length=8, max_length=128)


@router.delete("/me/social/{provider}", operation_id="unlinkSocial")
def unlink_social(
    provider: OAuthProvider,
    customer: Customer = Depends(_locked_customer),
    db: Session = Depends(get_db),
) -> UserMe:
    return service.unlink(db, customer, provider)


@router.post("/me/password/send-otp", operation_id="sendPasswordOtp")
def send_password_otp(
    request: Request,
    customer: Customer = Depends(_locked_customer),
    db: Session = Depends(get_db),
) -> AuthMessage:
    challenges.send_account_otp(
        db, request.app.state.settings, customer, challenges.CHANGE
    )
    return AuthMessage(message="Đã gửi mã OTP. Mã có hiệu lực trong 5 phút.")


@router.post("/me/password", operation_id="changePassword")
def change_password(
    payload: ChangePasswordRequest,
    request: Request,
    customer: Customer = Depends(_locked_customer),
    db: Session = Depends(get_db),
) -> UserMe:
    return challenges.change_customer_password(
        db, customer, _customer_session_hash(request), payload
    )


@router.post("/me/email/verification", operation_id="sendEmailVerification")
def send_verification(
    request: Request,
    customer: Customer = Depends(_locked_customer),
    db: Session = Depends(get_db),
) -> AuthMessage:
    challenges.send_account_otp(
        db, request.app.state.settings, customer, challenges.VERIFY
    )
    return AuthMessage(message="Đã gửi mã xác minh. Mã có hiệu lực trong 5 phút.")


@router.post("/me/email/verify", operation_id="verifyEmail")
def verify_email(
    payload: OtpRequest,
    customer: Customer = Depends(_locked_customer),
    db: Session = Depends(get_db),
) -> UserMe:
    return challenges.verify_customer_email(db, customer, payload.otp_code)


@router.post(
    "/internal/me/password",
    response_model=InternalMe,
    operation_id="changeInternalPassword",
    tags=["internal-auth"],
)
def change_internal_password(
    payload: InternalChangePasswordRequest,
    request: Request,
    account: InternalAccount = Depends(_locked_internal),
    db: Session = Depends(get_db),
) -> InternalMe:
    return challenges.change_internal_password(
        db,
        account,
        _internal_session_hash(request),
        payload.current_password,
        payload.new_password,
        payload.confirm_password,
    )
