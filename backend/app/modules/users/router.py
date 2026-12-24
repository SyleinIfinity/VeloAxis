from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.customer_mutation import customer_mutation
from app.db.session import get_db
from app.modules.auth.dependencies import get_current_user
from app.modules.users import service as users_service
from app.modules.users.models import User
from app.modules.users.schemas import UpdateMeRequest, UserMe

router = APIRouter(prefix="/api/v1", tags=["users"])


@router.get("/me", response_model=UserMe, operation_id="getMe")
def get_me(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> UserMe:
    return users_service.get_me(db, current_user)


@router.patch(
    "/me",
    response_model=UserMe,
    operation_id="updateMe",
    dependencies=[Depends(customer_mutation)],
)
def update_me(
    payload: UpdateMeRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> UserMe:
    return users_service.update_me(db, current_user, payload)
