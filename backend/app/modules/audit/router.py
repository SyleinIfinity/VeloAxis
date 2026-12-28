"""Audit module read-only Admin router (F05 audit_logs)."""

from __future__ import annotations

from fastapi import APIRouter, Depends, Query
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.modules.audit.models import AuditLog
from app.modules.audit.schemas import AuditLogDTO
from app.modules.auth.dependencies import require_admin
from app.modules.users.models import InternalAccount

router = APIRouter(prefix="/api/v1/admin", tags=["audit"])


@router.get("/audit-logs", response_model=list[AuditLogDTO])
def admin_audit_logs(
    limit: int = Query(default=50, ge=1, le=200),
    _admin: InternalAccount = Depends(require_admin),
    db: Session = Depends(get_db),
) -> list[AuditLogDTO]:
    rows = list(
        db.scalars(select(AuditLog).order_by(AuditLog.created_at.desc()).limit(limit))
    )
    return [AuditLogDTO.model_validate(r, from_attributes=True) for r in rows]
