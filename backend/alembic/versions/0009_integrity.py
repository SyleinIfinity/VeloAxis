"""Constrain lookup codes and stock deltas, and index staff order history."""

from alembic import op

revision = "0009_integrity"
down_revision = "0001_erd_v5"
branch_labels = None
depends_on = None

CODES = {
    "customers": "customer_code",
    "internal_accounts": "employee_code",
    "categories": "category_code",
    "brands": "brand_code",
    "products": "product_code",
    "product_variants": "sku",
    "payments": "transaction_code",
    "voucher_programs": "program_code",
    "voucher_releases": "code",
    "customer_vouchers": "voucher_code",
    "operational_issues": "issue_code",
}


# Server-issued references remain stable across edits and retries.
# A merchant's SKU, barcode and promo code have their own catalog rules.
ISSUED = {t: c for t, c in CODES.items() if t != "product_variants"}
ISSUED.update(orders="order_number", stock_movements="id")


def upgrade() -> None:
    op.execute("""CREATE FUNCTION public.reject_lookup_code_change() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
    RAISE EXCEPTION 'Cannot change issued code on %', TG_TABLE_NAME
        USING ERRCODE = '23514', CONSTRAINT = TG_NAME;
END
$$""")
    for table, column in ISSUED.items():
        op.execute(f"""CREATE TRIGGER {table}_immutable_code BEFORE UPDATE OF {column} ON public.{table}
    FOR EACH ROW WHEN (OLD.{column} IS DISTINCT FROM NEW.{column})
    EXECUTE FUNCTION public.reject_lookup_code_change()""")
    for table, column in CODES.items():
        op.create_check_constraint(
            op.f(f"{table}_lookup_code_check"),
            table,
            f"{column} !~ '^[[:space:]]|[[:space:]]$' AND {column} <> ''",
            schema="public",
        )
    op.create_check_constraint(
        op.f("stock_movements_delta_check"),
        "stock_movements",
        """CASE kind
        WHEN 'IMPORT' THEN delta_on_hand > 0 AND delta_reserved = 0
        WHEN 'ADJUST' THEN delta_on_hand <> 0 AND delta_reserved = 0
        WHEN 'RESERVE' THEN delta_on_hand = 0 AND delta_reserved > 0
        WHEN 'RELEASE' THEN delta_on_hand = 0 AND delta_reserved < 0
        WHEN 'CONSUME' THEN delta_on_hand < 0 AND delta_reserved = delta_on_hand
        ELSE false END""",
        schema="public",
    )
    op.execute("""CREATE INDEX orders_staff_created_idx
        ON public.orders (assigned_staff_id, created_at DESC, id DESC)
        WHERE assigned_staff_id IS NOT NULL""")
    op.drop_index("orders_assigned_staff_idx", table_name="orders", schema="public")


def downgrade() -> None:
    for table in ISSUED:
        op.execute(f"DROP TRIGGER {table}_immutable_code ON public.{table}")
    op.execute("DROP FUNCTION public.reject_lookup_code_change()")
    op.execute("""CREATE INDEX orders_assigned_staff_idx ON public.orders (assigned_staff_id)
        WHERE assigned_staff_id IS NOT NULL""")
    op.drop_index("orders_staff_created_idx", table_name="orders", schema="public")
    op.drop_constraint(
        op.f("stock_movements_delta_check"),
        "stock_movements",
        type_="check",
        schema="public",
    )
    for table in CODES:
        op.drop_constraint(
            op.f(f"{table}_lookup_code_check"), table, type_="check", schema="public"
        )
