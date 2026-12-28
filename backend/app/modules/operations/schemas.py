"""Domain F (F04 operational_issues) Pydantic schemas."""

from __future__ import annotations

from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, Field

IssueStatus = Literal["OPEN", "IN_REVIEW", "RESOLVED", "CLOSED"]


class IssueDTO(BaseModel):
    id: UUID
    issue_code: str
    order_id: UUID | None
    variant_id: str | None
    reported_by: UUID
    reason: str
    status: IssueStatus
    handled_by: UUID | None
    resolution: str | None
    created_at: datetime
    closed_at: datetime | None


class OrderIssueRequest(BaseModel):
    reason: str = Field(min_length=3, max_length=500)


class InventoryIssueRequest(BaseModel):
    reason: str = Field(min_length=3, max_length=500)


class IssueUpdateRequest(BaseModel):
    status: Literal["IN_REVIEW", "RESOLVED", "CLOSED"]
    resolution: str = Field(min_length=2, max_length=500)
