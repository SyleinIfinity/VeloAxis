from fastapi import APIRouter, Depends, Request
from sqlalchemy.orm import Session

from app.core.customer_mutation import customer_mutation
from app.db.session import get_db
from app.integrations.gcs.storage import MediaStorage
from app.modules.auth.dependencies import (
    get_current_customer,
    get_current_internal,
    get_locked_customer,
)
from app.modules.media.cleanup import cleanup_pending
from app.modules.media.dependencies import get_storage
from app.modules.users import account_service
from app.modules.users import service as users_service
from app.modules.users.models import Customer, InternalAccount
from app.modules.users.schemas import (
    InternalMe,
    UpdateAvatarRequest,
    UpdateMeRequest,
    UserMe,
)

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
    customer: Customer = Depends(get_locked_customer),
    db: Session = Depends(get_db),
) -> UserMe:
    return users_service.update_me(db, customer, payload)


@router.patch(
    "/me/avatar",
    response_model=UserMe,
    operation_id="updateMyAvatar",
    dependencies=[Depends(customer_mutation)],
)
def update_avatar(
    payload: UpdateAvatarRequest,
    request: Request,
    storage: MediaStorage = Depends(get_storage),
    customer: Customer = Depends(get_locked_customer),
    db: Session = Depends(get_db),
) -> UserMe:
    queued = account_service.change_avatar(db, customer.id, payload.asset_id)
    # Xóa đối tượng sau commit; lỗi xóa được giữ lại để thử lại.
    cleanup_pending(request.app.state.database_session, storage, queued)
    db.refresh(customer)
    return users_service.get_me(db, customer)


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
