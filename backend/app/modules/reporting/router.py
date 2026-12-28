"""Reporting endpoints are exclusively available to activated administrators."""

from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Depends, Query, Response
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.modules.auth.dependencies import require_admin
from app.modules.reporting import service
from app.modules.reporting.export import summary_csv
from app.modules.reporting.schemas import AdminSummaryDTO, ReportQuery
from app.modules.users.models import InternalAccount

router = APIRouter(prefix="/api/v1/admin", tags=["reporting"])
Filters = Annotated[ReportQuery, Query()]
Admin = Annotated[InternalAccount, Depends(require_admin)]
DB = Annotated[Session, Depends(get_db)]


@router.get("/reports/summary")
def admin_report_summary(query: Filters, _admin: Admin, db: DB) -> AdminSummaryDTO:
    return service.get_admin_summary(db, query)


@router.get(
    "/reports/export",
    response_class=Response,
    responses={200: {"content": {"text/csv": {"schema": {"type": "string"}}}}},
)
def export_admin_report(query: Filters, _admin: Admin, db: DB) -> Response:
    report = service.get_admin_summary(db, query)
    return Response(
        summary_csv(report),
        media_type="text/csv",
        headers={
            "Content-Disposition": 'attachment; filename="veloaxis-report.csv"',
            "Cache-Control": "private, no-store",
        },
    )
