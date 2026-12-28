"""Transition an empty legacy database to v5. Keep the existing v5 revision ID."""

from pathlib import Path

from sqlalchemy import inspect, text

from alembic import op

revision = "0001_erd_v5"
down_revision = "0008"
branch_labels = None
depends_on = None

# Only these explicitly owned objects may be replaced. Never drop a schema or
# cascade to dependent objects. Existing data needs a separate, reviewed ETL.
LEGACY_TABLES = """
audit_logs auth_challenges auth_sessions brands categories chat_messages
chat_sessions email_attempts email_outbox favorites inventories
inventory_reservations media_assets order_items order_status_history orders
payment_events payments product_images product_variants products social_identities
stock_movements user_addresses user_vouchers users voucher_programs
voucher_recipients voucher_redemptions voucher_releases
""".split()


def upgrade() -> None:
    connection = op.get_bind()
    inspector = inspect(connection)
    tables = set(inspector.get_table_names(schema="public")) - {"alembic_version"}
    views = set(inspector.get_view_names(schema="public"))
    if tables != set(LEGACY_TABLES) or views != {"variants", "order_details"}:
        raise RuntimeError(
            "Unexpected legacy schema. Compare with 0008 before migrating."
        )
    names = ", ".join(f"public.{name}" for name in LEGACY_TABLES)
    op.execute(f"LOCK TABLE {names} IN ACCESS EXCLUSIVE MODE NOWAIT")
    for name in LEGACY_TABLES:
        if connection.scalar(text(f"SELECT EXISTS (SELECT FROM public.{name})")):
            raise RuntimeError(
                f"Legacy data in {name}. Stop and migrate a copy using the ERD v5 "
                "cutover procedure in docs/development/database-migration.md."
            )
    op.execute("DROP VIEW public.variants, public.order_details")
    op.execute(f"DROP TABLE {names}")
    path = Path(__file__).resolve().parents[1] / "sql" / "0001_erd_v5.sql"
    # Alembic owns the transaction, including replacement of the empty tables.
    sql = path.read_text(encoding="utf-8")
    op.execute(
        text(
            "\n".join(
                line
                for line in sql.splitlines()
                if line.strip() not in {"BEGIN;", "COMMIT;"}
            )
        )
    )


def downgrade() -> None:
    raise NotImplementedError("Restore the verified pre-v5 backup instead.")
