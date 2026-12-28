"""Audit module schemas (F05 audit_logs)."""

from __future__ import annotations

from datetime import datetime
from typing import Any
from uuid import UUID

from pydantic import BaseModel


class AuditLogDTO(BaseModel):
    id: int
    actor_type: str
    customer_id: UUID | None
    internal_account_id: UUID | None
    actor_role: str | None
    action: str
    entity_type: str
    entity_id: str
    changes: dict[str, Any]
    reason: str | None
    request_id: str
    created_at: datetime
