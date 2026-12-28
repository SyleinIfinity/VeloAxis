"""Operations router: Staff inventory discrepancy reports and Admin issue handling."""

from __future__ import annotations

from uuid import UUID

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.customer_mutation import customer_mutation
from app.db.session import get_db
from app.modules.auth.dependencies import require_admin, require_staff_or_admin
from app.modules.operations import service
from app.modules.operations.schemas import (
    InventoryIssueRequest,
    IssueDTO,
    IssueUpdateRequest,
)
from app.modules.users.models import InternalAccount

router = APIRouter(prefix="/api/v1", tags=["operations"])
write_guard = [Depends(customer_mutation)]


@router.post(
    "/staff/inventory/{variant_id}/issues",
    response_model=IssueDTO,
    status_code=201,
    dependencies=write_guard,
)
def staff_report_inventory_issue(
    variant_id: str,
    payload: InventoryIssueRequest,
    actor: InternalAccount = Depends(require_staff_or_admin),
    db: Session = Depends(get_db),
) -> IssueDTO:
    issue = service.report_inventory_issue(
        db, actor=actor, variant_id=variant_id, reason=payload.reason
    )
    return IssueDTO.model_validate(issue, from_attributes=True)


@router.get("/admin/issues", response_model=list[IssueDTO])
def admin_list_issues(
    status: str | None = Query(default=None),
    _admin: InternalAccount = Depends(require_admin),
    db: Session = Depends(get_db),
) -> list[IssueDTO]:
    rows = service.list_issues(db, status=status)
    return [IssueDTO.model_validate(r, from_attributes=True) for r in rows]


@router.patch(
    "/admin/issues/{issue_id}",
    response_model=IssueDTO,
    dependencies=write_guard,
)
def admin_update_issue(
    issue_id: UUID,
    payload: IssueUpdateRequest,
    admin: InternalAccount = Depends(require_admin),
    db: Session = Depends(get_db),
) -> IssueDTO:
    issue = service.update_issue(
        db,
        admin=admin,
        issue_id=issue_id,
        status=payload.status,
        resolution=payload.resolution,
    )
    return IssueDTO.model_validate(issue, from_attributes=True)
