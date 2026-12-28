from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.customer_mutation import customer_mutation
from app.db.session import get_db
from app.modules.auth.dependencies import get_current_customer, get_current_internal
from app.modules.users import service as users_service
from app.modules.users.models import Customer, InternalAccount
from app.modules.users.schemas import InternalMe, UpdateMeRequest, UserMe

router = APIRouter(prefix="/api/v1", tags=["users"])


@router.get("/me", response_model=UserMe, operation_id="getMe")
def get_me(
    customer: Customer = Depends(get_current_customer),
    db: Session = Depends(get_db),
) -> UserMe:
    return users_service.get_me(db, customer)


@router.patch(
    "/me",
    response_model=UserMe,
    operation_id="updateMe",
    dependencies=[Depends(customer_mutation)],
)
def update_me(
    payload: UpdateMeRequest,
    customer: Customer = Depends(get_current_customer),
    db: Session = Depends(get_db),
) -> UserMe:
    return users_service.update_me(db, customer, payload)


@router.get(
    "/internal/me",
    response_model=InternalMe,
    operation_id="getInternalMe",
    tags=["internal-auth"],
)
def get_internal_me(
    account: InternalAccount = Depends(get_current_internal),
) -> InternalMe:
    return users_service.build_internal_me(account)
