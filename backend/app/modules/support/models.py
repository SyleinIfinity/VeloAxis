"""ERD v7 H01–H03. Human conversations have independent ownership and history."""

from datetime import datetime
from uuid import UUID

from sqlalchemy import (
    BigInteger,
    DateTime,
    ForeignKey,
    ForeignKeyConstraint,
    Identity,
    Index,
    String,
    Text,
    UniqueConstraint,
    text,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


class SupportConversation(Base):
    __tablename__ = "support_conversations"
    __table_args__ = (
        Index("support_queue_idx", "status", "queued_at"),
        Index("support_customer_idx", "customer_id", "last_message_at"),
    )
    id: Mapped[UUID] = mapped_column(
        primary_key=True, server_default=text("gen_random_uuid()")
    )
    conversation_code: Mapped[str] = mapped_column(String(24), unique=True)
    customer_id: Mapped[UUID | None] = mapped_column(
        ForeignKey("customers.id", ondelete="RESTRICT")
    )
    guest_token_hash: Mapped[str | None] = mapped_column(String(128))
    chat_session_id: Mapped[UUID | None] = mapped_column(
        ForeignKey("chat_sessions.id", ondelete="SET NULL")
    )
    subject: Mapped[str | None] = mapped_column(String(200))
    status: Mapped[str] = mapped_column(String(20), server_default="WAITING")
    queued_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=text("now()")
    )
    last_message_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    closed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    version: Mapped[int] = mapped_column(server_default="1")
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=text("now()")
    )


class SupportAssignment(Base):
    __tablename__ = "support_assignments"
    __table_args__ = (
        UniqueConstraint("conversation_id", "id", name="support_assignments_pair_key"),
        Index(
            "support_one_open_idx",
            "conversation_id",
            unique=True,
            postgresql_where=text("ended_at IS NULL"),
        ),
        Index("support_staff_idx", "staff_id", "ended_at"),
    )
    id: Mapped[UUID] = mapped_column(
        primary_key=True, server_default=text("gen_random_uuid()")
    )
    conversation_id: Mapped[UUID] = mapped_column(
        ForeignKey("support_conversations.id", ondelete="RESTRICT")
    )
    staff_id: Mapped[UUID] = mapped_column(
        ForeignKey("internal_accounts.id", ondelete="RESTRICT")
    )
    assigned_by: Mapped[UUID] = mapped_column(
        ForeignKey("internal_accounts.id", ondelete="RESTRICT")
    )
    started_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=text("now()")
    )
    ended_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    end_reason: Mapped[str | None] = mapped_column(String(255))


class SupportMessage(Base):
    __tablename__ = "support_messages"
    __table_args__ = (
        ForeignKeyConstraint(
            ["conversation_id", "assignment_id"],
            ["support_assignments.conversation_id", "support_assignments.id"],
            name="support_messages_sender_fkey",
            ondelete="RESTRICT",
        ),
        UniqueConstraint(
            "conversation_id", "idempotency_key", name="support_messages_retry_key"
        ),
        Index("support_history_idx", "conversation_id", "id"),
    )
    id: Mapped[int] = mapped_column(BigInteger, Identity(always=True), primary_key=True)
    conversation_id: Mapped[UUID] = mapped_column(
        ForeignKey("support_conversations.id", ondelete="RESTRICT")
    )
    sender_type: Mapped[str] = mapped_column(String(16))
    assignment_id: Mapped[UUID | None]
    content: Mapped[str] = mapped_column(Text)
    idempotency_key: Mapped[UUID]
    read_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=text("now()")
    )
