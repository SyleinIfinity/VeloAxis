"""Staff management & invitation activation HTTP router."""

from __future__ import annotations

from uuid import UUID

from fastapi import APIRouter, Depends, Query, Request, Response
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.core.customer_mutation import customer_mutation
from app.db.session import get_db
from app.modules.auth.dependencies import require_admin
from app.modules.staff import service
from app.modules.staff.schemas import (
    ActivateStaffRequest,
    CreateStaffRequest,
    StaffDTO,
    StaffPageDTO,
    UpdateStaffStatusRequest,
)
from app.modules.users.models import InternalAccount

router = APIRouter(prefix="/api/v1", tags=["staff"])
write_guard = [Depends(customer_mutation)]


def _settings(request: Request) -> Settings:
    s = getattr(request.app.state, "settings", None)
    return s if isinstance(s, Settings) else Settings()


@router.get("/admin/staff", response_model=StaffPageDTO)
def list_staff(
    q: str = Query(default=""),
    status: str | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    _admin: InternalAccount = Depends(require_admin),
    db: Session = Depends(get_db),
) -> StaffPageDTO:
    return service.list_staff(db, q=q, status=status, page=page, page_size=page_size)


@router.get("/admin/staff/{staff_id}", response_model=StaffDTO)
def get_staff(
    staff_id: UUID,
    _admin: InternalAccount = Depends(require_admin),
    db: Session = Depends(get_db),
) -> StaffDTO:
    return service.get_staff(db, staff_id)


@router.post(
    "/admin/staff",
    response_model=StaffDTO,
    status_code=201,
    dependencies=write_guard,
)
def create_staff(
    payload: CreateStaffRequest,
    request: Request,
    admin: InternalAccount = Depends(require_admin),
    db: Session = Depends(get_db),
) -> StaffDTO:
    return service.create_staff(
        db, admin=admin, payload=payload, settings=_settings(request)
    )


@router.post(
    "/admin/staff/{staff_id}/invitations",
    response_model=StaffDTO,
    status_code=202,
    dependencies=write_guard,
)
def resend_staff_invitation(
    staff_id: UUID,
    request: Request,
    admin: InternalAccount = Depends(require_admin),
    db: Session = Depends(get_db),
) -> StaffDTO:
    return service.resend_staff_invitation(
        db, admin=admin, staff_id=staff_id, settings=_settings(request)
    )


@router.patch(
    "/admin/staff/{staff_id}",
    response_model=StaffDTO,
    dependencies=write_guard,
)
def update_staff_status(
    staff_id: UUID,
    payload: UpdateStaffStatusRequest,
    admin: InternalAccount = Depends(require_admin),
    db: Session = Depends(get_db),
) -> StaffDTO:
    return service.update_staff_status(
        db, admin=admin, staff_id=staff_id, payload=payload
    )


@router.post("/internal/auth/staff/activate", status_code=204, tags=["internal-auth"])
def activate_staff_internal(
    payload: ActivateStaffRequest,
    db: Session = Depends(get_db),
) -> Response:
    service.activate_staff(db, payload)
    return Response(status_code=204)


@router.post("/auth/staff/activate", status_code=204, include_in_schema=False)
def activate_staff_compat(
    payload: ActivateStaffRequest,
    db: Session = Depends(get_db),
) -> Response:
    service.activate_staff(db, payload)
    return Response(status_code=204)
