"""Task 05: minimal customer website inbox, separately approved from ERD v7.

Revision ID: 0012_customer_notifications
Revises: 0011_erd_v7
"""

import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

revision = "0012_customer_notifications"
down_revision = "0011_erd_v7"
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Historical snapshots finish with pg_catalog search_path on the same connection.
    op.execute("SET LOCAL search_path TO public, pg_catalog")
    op.create_table(
        "customer_notifications",
        sa.Column(
            "id",
            postgresql.UUID(as_uuid=True),
            server_default=sa.text("gen_random_uuid()"),
            primary_key=True,
        ),
        sa.Column(
            "customer_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("customers.id", ondelete="RESTRICT"),
            nullable=False,
        ),
        sa.Column("event_type", sa.String(40), nullable=False),
        sa.Column("source_key", sa.String(160), nullable=False),
        sa.Column("title", sa.String(160), nullable=False),
        sa.Column("body", sa.String(1000), nullable=False),
        sa.Column("target_path", sa.String(300), nullable=False),
        sa.Column("read_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.UniqueConstraint("source_key", name="customer_notifications_source_key_key"),
    )
    op.create_index(
        "customer_notifications_customer_created_idx",
        "customer_notifications",
        ["customer_id", "created_at", "id"],
    )


def downgrade() -> None:
    op.execute("SET LOCAL search_path TO public, pg_catalog")
    # Historical inbox data must be exported/handled by the database owner first.
    op.execute(
        "DO $$ BEGIN IF EXISTS(SELECT 1 FROM customer_notifications) THEN RAISE EXCEPTION 'Customer inbox is not empty; preserve notifications before downgrade'; END IF; END $$;"
    )
    op.drop_table("customer_notifications")
