"""Domain C inventory, reservations, ledger and stocktakes."""

from __future__ import annotations

import uuid
from datetime import datetime

from sqlalchemy import (
    BigInteger,
    DateTime,
    ForeignKey,
    ForeignKeyConstraint,
    Identity,
    Index,
    Integer,
    String,
    Text,
    text,
)
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


class Inventory(Base):
    __tablename__ = "inventories"

    variant_id: Mapped[str] = mapped_column(
        Text, ForeignKey("product_variants.id", ondelete="RESTRICT"), primary_key=True
    )
    on_hand: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    reserved: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    version: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=text("now()")
    )


class InventoryReservation(Base):
    __tablename__ = "inventory_reservations"
    __table_args__ = (
        ForeignKeyConstraint(
            ["order_id", "variant_id"],
            ["order_items.order_id", "order_items.variant_id"],
            name="inventory_reservations_order_item_fkey",
            ondelete="RESTRICT",
        ),
        Index("inventory_reservations_status_expires_idx", "status", "expires_at"),
    )

    order_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True)
    variant_id: Mapped[str] = mapped_column(Text, primary_key=True)
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="RESERVED")
    expires_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False
    )
    reserved_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=text("now()")
    )
    released_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    consumed_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )


class StockMovement(Base):
    __tablename__ = "stock_movements"
    __table_args__ = (
        ForeignKeyConstraint(
            ["order_id", "variant_id"],
            ["inventory_reservations.order_id", "inventory_reservations.variant_id"],
            name="stock_movements_reservation_fkey",
            ondelete="RESTRICT",
        ),
        Index(
            "stock_movements_variant_created_idx", "variant_id", text("created_at DESC")
        ),
        ForeignKeyConstraint(
            ["stocktake_id", "variant_id"],
            ["stocktake_items.stocktake_id", "stocktake_items.variant_id"],
            name="stock_movements_stocktake_fkey",
            ondelete="RESTRICT",
        ),
        Index(
            "stock_movements_stocktake_uidx",
            "stocktake_id",
            "variant_id",
            unique=True,
            postgresql_where=text("stocktake_id IS NOT NULL"),
        ),
    )

    id: Mapped[int] = mapped_column(BigInteger, Identity(always=True), primary_key=True)
    variant_id: Mapped[str] = mapped_column(
        Text, ForeignKey("inventories.variant_id", ondelete="RESTRICT"), nullable=False
    )
    order_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), nullable=True
    )
    internal_account_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("internal_accounts.id", ondelete="RESTRICT"),
        nullable=True,
    )
    kind: Mapped[str] = mapped_column(String(20), nullable=False)
    delta_on_hand: Mapped[int] = mapped_column(Integer, nullable=False)
    delta_reserved: Mapped[int] = mapped_column(Integer, nullable=False)
    reason: Mapped[str] = mapped_column(String(255), nullable=False)
    request_key: Mapped[str] = mapped_column(String(128), unique=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=text("now()")
    )
    stocktake_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True))


class Stocktake(Base):
    __tablename__ = "stocktakes"
    __table_args__ = (
        Index("stocktakes_submitter_idx", "submitted_by", "submitted_at", "id"),
        Index("stocktakes_status_idx", "status", "submitted_at", "id"),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, server_default=text("gen_random_uuid()")
    )
    stocktake_code: Mapped[str] = mapped_column(String(24), unique=True)
    submitted_by: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("internal_accounts.id", ondelete="RESTRICT")
    )
    submitted_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=text("now()")
    )
    reason: Mapped[str] = mapped_column(String(200))
    request_key: Mapped[str] = mapped_column(String(128), unique=True)
    status: Mapped[str] = mapped_column(String(16), server_default=text("'PENDING'"))
    reviewed_by: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("internal_accounts.id", ondelete="RESTRICT")
    )
    reviewed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    review_note: Mapped[str | None] = mapped_column(String(200))


class StocktakeItem(Base):
    __tablename__ = "stocktake_items"
    __table_args__ = (Index("stocktake_items_variant_idx", "variant_id"),)

    stocktake_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("stocktakes.id", ondelete="RESTRICT"), primary_key=True
    )
    variant_id: Mapped[str] = mapped_column(
        ForeignKey("inventories.variant_id", ondelete="RESTRICT"), primary_key=True
    )
    expected_version: Mapped[int] = mapped_column(Integer)
    on_hand: Mapped[int] = mapped_column(Integer)
    reserved: Mapped[int] = mapped_column(Integer)
    counted_on_hand: Mapped[int] = mapped_column(Integer)
