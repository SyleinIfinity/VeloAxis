"""Require brand logos and separate human support from chatbot sessions."""

from pathlib import Path

from alembic import op

revision = "0010_erd_v6"
down_revision = "0009_integrity"
branch_labels = None
depends_on = None


def upgrade() -> None:
    sql = Path(__file__).parents[1] / "sql/0010_erd_v6.sql"
    op.get_bind().exec_driver_sql(sql.read_text(encoding="utf-8"))


def downgrade() -> None:
    conn = op.get_bind()
    conn.exec_driver_sql(
        "LOCK TABLE public.support_conversations IN ACCESS EXCLUSIVE MODE"
    )
    if conn.exec_driver_sql(
        "SELECT 1 FROM public.support_conversations LIMIT 1"
    ).first():
        raise RuntimeError("Archive support history before downgrade")
    conn.exec_driver_sql("""
        DROP TABLE public.support_messages, public.support_assignments, public.support_conversations;
        DROP SEQUENCE public.seq_conversation_code;
        DROP TRIGGER media_protect_logo ON public.media_assets;
        DROP TRIGGER brands_check_image ON public.brands;
        DROP FUNCTION public.require_brand_image(), public.protect_brand_image();
        ALTER TABLE public.brands ALTER COLUMN logo_asset_id DROP NOT NULL;
    """)
