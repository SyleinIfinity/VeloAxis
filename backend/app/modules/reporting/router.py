"""Admin Reporting summary HTTP router."""

from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.modules.auth.dependencies import require_admin
from app.modules.reporting import service
from app.modules.reporting.schemas import AdminSummaryDTO
from app.modules.users.models import InternalAccount

router = APIRouter(prefix="/api/v1/admin", tags=["reporting"])


@router.get("/reports/summary", response_model=AdminSummaryDTO)
def admin_report_summary(
    _admin: InternalAccount = Depends(require_admin),
    db: Session = Depends(get_db),
) -> AdminSummaryDTO:
    return service.get_admin_summary(db)
