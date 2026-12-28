"""Domain D (D01, D02) ORM models matching ERD v7."""

from __future__ import annotations

import uuid
from datetime import datetime
from typing import Any

from sqlalchemy import (
    CHAR,
    BigInteger,
    Boolean,
    ColumnElement,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    UniqueConstraint,
    text,
)
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.ext.hybrid import hybrid_property
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base

ASYNC_PAYMENT_FAILED = "ASYNC_PAYMENT_FAILED"


class Payment(Base):
    __tablename__ = "payments"
    __table_args__ = (
        UniqueConstraint("order_id", "id", name="payments_order_id_id_key"),
        UniqueConstraint(
            "provider",
            "environment",
            "payment_mode",
            "idempotency_key",
            name="payments_provider_env_mode_idem_key",
        ),
        UniqueConstraint(
            "provider",
            "environment",
            "payment_mode",
            "intent_id",
            name="payments_provider_env_mode_intent_key",
        ),
        UniqueConstraint(
            "provider",
            "environment",
            "payment_mode",
            "session_id",
            name="payments_provider_env_mode_session_key",
        ),
        Index(
            "payments_one_active_per_order_idx",
            "order_id",
            unique=True,
            postgresql_where=text(
                "status IN ('CREATING', 'PENDING', 'PROCESSING', 'REVIEW_REQUIRED')"
            ),
        ),
        Index("payments_order_status_idx", "order_id", "status"),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, server_default=text("gen_random_uuid()")
    )
    transaction_code: Mapped[str] = mapped_column(
        String(24), unique=True, nullable=False
    )
    order_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("orders.id", ondelete="RESTRICT"), nullable=False
    )
    provider: Mapped[str] = mapped_column(String(20), nullable=False, default="STRIPE")
    environment: Mapped[str] = mapped_column(String(20), nullable=False, default="dev")
    payment_mode: Mapped[str] = mapped_column(
        String(12), nullable=False, default="TEST"
    )
    idempotency_key: Mapped[str] = mapped_column(String(128), nullable=False)
    session_id: Mapped[str | None] = mapped_column(String(255), nullable=True)
    intent_id: Mapped[str | None] = mapped_column(String(255), nullable=True)
    expected_amount: Mapped[int] = mapped_column(BigInteger, nullable=False)
    paid_amount: Mapped[int | None] = mapped_column(BigInteger, nullable=True)
    currency: Mapped[str] = mapped_column(CHAR(3), nullable=False, default="VND")
    status: Mapped[str] = mapped_column(String(24), nullable=False, default="CREATING")
    review_required: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False
    )
    review_reason: Mapped[str | None] = mapped_column(Text, nullable=True)
    last_error_code: Mapped[str | None] = mapped_column(String(80), nullable=True)
    requested_expires_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False
    )
    provider_expires_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    paid_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=text("now()")
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=text("now()")
    )

    @hybrid_property
    def unresolved_failure(self) -> bool:
        """A failed attempt with a session may still collect unless Stripe closed it."""
        return (
            self.status == "FAILED"
            and self.session_id is not None
            and self.last_error_code != ASYNC_PAYMENT_FAILED
        )

    @unresolved_failure.inplace.expression
    @classmethod
    def _unresolved_failure_expression(cls) -> ColumnElement[bool]:
        return (
            (cls.status == "FAILED")
            & cls.session_id.is_not(None)
            & cls.last_error_code.is_distinct_from(ASYNC_PAYMENT_FAILED)
        )


class PaymentEvent(Base):
    __tablename__ = "payment_events"
    __table_args__ = (
        UniqueConstraint(
            "provider",
            "environment",
            "payment_mode",
            "provider_event_id",
            name="payment_events_provider_event_key",
        ),
        Index("payment_events_status_next_attempt_idx", "status", "next_attempt_at"),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, server_default=text("gen_random_uuid()")
    )
    payment_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("payments.id", ondelete="RESTRICT"),
        nullable=True,
    )
    provider: Mapped[str] = mapped_column(String(20), nullable=False, default="STRIPE")
    environment: Mapped[str] = mapped_column(String(20), nullable=False, default="dev")
    payment_mode: Mapped[str] = mapped_column(
        String(12), nullable=False, default="TEST"
    )
    provider_event_id: Mapped[str] = mapped_column(String(255), nullable=False)
    event_type: Mapped[str] = mapped_column(String(120), nullable=False)
    object_id: Mapped[str] = mapped_column(String(255), nullable=False)
    payload: Mapped[dict[str, Any]] = mapped_column(JSONB, nullable=False)
    status: Mapped[str] = mapped_column(String(24), nullable=False, default="RECEIVED")
    attempts: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    next_attempt_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    lease_until: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    error_code: Mapped[str | None] = mapped_column(String(80), nullable=True)
    event_created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False
    )
    received_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=text("now()")
    )
    processed_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )


class PaymentRefund(Base):
    """One full refund per settled Stripe payment."""

    __tablename__ = "payment_refunds"
    payment_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("payments.id", ondelete="RESTRICT"), primary_key=True
    )
    requested_by: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("internal_accounts.id", ondelete="RESTRICT")
    )
    idempotency_key: Mapped[str] = mapped_column(String(128), unique=True)
    amount: Mapped[int] = mapped_column(BigInteger)
    reason: Mapped[str] = mapped_column(String(255))
    refund_id: Mapped[str | None] = mapped_column(String(255), unique=True)
    status: Mapped[str] = mapped_column(String(24))
    history: Mapped[list[dict[str, Any]]] = mapped_column(JSONB)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=text("now()")
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=text("now()")
    )
