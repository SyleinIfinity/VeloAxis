"""Persist customer carts and selected SKU quantities."""

from pathlib import Path

from alembic import op

revision = "0011_erd_v7"
down_revision = "0010_erd_v6"
branch_labels = None
depends_on = None


def upgrade() -> None:
    sql = Path(__file__).parents[1] / "sql/0011_erd_v7.sql"
    op.get_bind().exec_driver_sql(sql.read_text(encoding="utf-8"))


def downgrade() -> None:
    conn = op.get_bind()
    conn.exec_driver_sql(
        "LOCK TABLE public.carts, public.cart_items IN ACCESS EXCLUSIVE MODE"
    )
    if conn.exec_driver_sql("SELECT EXISTS (SELECT FROM public.carts)").scalar_one():
        raise RuntimeError("Refusing to drop customer carts with existing data")
    op.drop_table("cart_items", schema="public")
    op.drop_table("carts", schema="public")
