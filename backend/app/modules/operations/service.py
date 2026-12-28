"""Operations module owns OperationalIssue (F04) creation, listing, and resolution."""

from __future__ import annotations

from datetime import UTC, datetime
from uuid import UUID

from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.codes import next_issue_code
from app.modules.audit.models import record_audit
from app.modules.catalog.models import ProductVariant
from app.modules.operations.models import OperationalIssue
from app.modules.orders.models import Order
from app.modules.users.models import InternalAccount


def report_order_issue(
    db: Session, *, actor: InternalAccount, order_id: UUID, reason: str
) -> OperationalIssue:
    order = db.get(Order, order_id)
    if order is None:
        raise HTTPException(404, "Không tìm thấy đơn hàng.")
    if actor.role_code == "STAFF" and order.assigned_staff_id != actor.id:
        raise HTTPException(404, "Không tìm thấy đơn hàng trong phạm vi phân công.")
    clean_reason = reason.strip()
    issue = OperationalIssue(
        issue_code=next_issue_code(db),
        order_id=order.id,
        variant_id=None,
        reported_by=actor.id,
        reason=clean_reason,
        status="OPEN",
    )
    db.add(issue)
    db.flush()
    record_audit(
        db,
        actor_type="INTERNAL",
        internal_account_id=actor.id,
        actor_role=actor.role_code,
        action="OPERATIONAL_ISSUE_REPORTED",
        entity_type="OPERATIONAL_ISSUE",
        entity_id=str(issue.id),
        changes={"issue_code": issue.issue_code, "order_id": str(order.id)},
        reason=clean_reason,
    )
    db.commit()
    return issue


def report_inventory_issue(
    db: Session, *, actor: InternalAccount, variant_id: str, reason: str
) -> OperationalIssue:
    if db.get(ProductVariant, variant_id) is None:
        raise HTTPException(404, "Không tìm thấy biến thể.")
    clean_reason = reason.strip()
    issue = OperationalIssue(
        issue_code=next_issue_code(db),
        order_id=None,
        variant_id=variant_id,
        reported_by=actor.id,
        reason=clean_reason,
        status="OPEN",
    )
    db.add(issue)
    db.flush()
    record_audit(
        db,
        actor_type="INTERNAL",
        internal_account_id=actor.id,
        actor_role=actor.role_code,
        action="INVENTORY_ISSUE_REPORTED",
        entity_type="OPERATIONAL_ISSUE",
        entity_id=str(issue.id),
        changes={"issue_code": issue.issue_code, "variant_id": variant_id},
        reason=clean_reason,
    )
    db.commit()
    return issue


def list_issues(db: Session, *, status: str | None = None) -> list[OperationalIssue]:
    stmt = select(OperationalIssue)
    if status:
        stmt = stmt.where(OperationalIssue.status == status.upper())
    return list(db.scalars(stmt.order_by(OperationalIssue.created_at.desc())))


def update_issue(
    db: Session,
    *,
    admin: InternalAccount,
    issue_id: UUID,
    status: str,
    resolution: str,
) -> OperationalIssue:
    issue = db.get(OperationalIssue, issue_id)
    if issue is None:
        raise HTTPException(404, "Không tìm thấy yêu cầu xử lý.")
    now = datetime.now(UTC)
    clean_resolution = resolution.strip()
    issue.status = status
    issue.handled_by = admin.id
    issue.resolution = clean_resolution
    if status in {"RESOLVED", "CLOSED"}:
        issue.closed_at = now
    record_audit(
        db,
        actor_type="INTERNAL",
        internal_account_id=admin.id,
        actor_role=admin.role_code,
        action="OPERATIONAL_ISSUE_UPDATED",
        entity_type="OPERATIONAL_ISSUE",
        entity_id=str(issue.id),
        changes={"status": issue.status},
        reason=clean_resolution,
    )
    db.commit()
    return issue
