"""Domain F (F05 audit_logs) ORM model and helper service matching ERD v7."""

from __future__ import annotations

import uuid
from datetime import datetime
from typing import Any, Literal

from sqlalchemy import (
    BigInteger,
    DateTime,
    ForeignKey,
    Identity,
    Index,
    String,
    Text,
    text,
)
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, Session, mapped_column

from app.db.base import Base

ActorType = Literal["CUSTOMER", "INTERNAL", "SYSTEM"]


class AuditLog(Base):
    __tablename__ = "audit_logs"
    __table_args__ = (
        Index(
            "audit_logs_entity_created_idx",
            "entity_type",
            "entity_id",
            text("created_at DESC"),
        ),
    )

    id: Mapped[int] = mapped_column(BigInteger, Identity(always=True), primary_key=True)
    actor_type: Mapped[str] = mapped_column(String(16), nullable=False)
    customer_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("customers.id", ondelete="RESTRICT"),
        nullable=True,
    )
    internal_account_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("internal_accounts.id", ondelete="RESTRICT"),
        nullable=True,
    )
    actor_role: Mapped[str | None] = mapped_column(String(20), nullable=True)
    action: Mapped[str] = mapped_column(String(100), nullable=False)
    entity_type: Mapped[str] = mapped_column(String(80), nullable=False)
    entity_id: Mapped[str] = mapped_column(Text, nullable=False)
    changes: Mapped[dict[str, Any]] = mapped_column(
        JSONB, nullable=False, default=dict, server_default=text("'{}'::jsonb")
    )
    reason: Mapped[str | None] = mapped_column(String(255), nullable=True)
    request_id: Mapped[str] = mapped_column(String(100), nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=text("now()")
    )


def record_audit(
    db: Session,
    *,
    actor_type: ActorType,
    customer_id: uuid.UUID | None = None,
    internal_account_id: uuid.UUID | None = None,
    actor_role: str | None = None,
    action: str,
    entity_type: str,
    entity_id: str,
    changes: dict[str, Any] | None = None,
    reason: str | None = None,
    request_id: str | None = None,
) -> AuditLog:
    if actor_type == "CUSTOMER":
        assert customer_id is not None and internal_account_id is None
        resolved_role = actor_role or "CUSTOMER"
    elif actor_type == "INTERNAL":
        assert internal_account_id is not None and customer_id is None
        resolved_role = actor_role
    else:
        customer_id = None
        internal_account_id = None
        resolved_role = None

    entry = AuditLog(
        actor_type=actor_type,
        customer_id=customer_id,
        internal_account_id=internal_account_id,
        actor_role=resolved_role,
        action=action,
        entity_type=entity_type,
        entity_id=str(entity_id),
        changes=changes or {},
        reason=reason,
        request_id=request_id or uuid.uuid4().hex,
    )
    db.add(entry)
    db.flush()
    return entry
