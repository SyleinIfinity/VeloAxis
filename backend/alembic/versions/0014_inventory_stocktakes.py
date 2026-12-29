"""Staff stocktakes and the ledger entries posted on approval."""

from alembic import op

revision = "0014_inventory_stocktakes"
down_revision = "0013_order_settlement"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("""
-- C08 · phieu_kiem_ke
CREATE SEQUENCE public.seq_stocktake_code;
CREATE TABLE public.stocktakes (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    stocktake_code varchar(24) NOT NULL UNIQUE CHECK (stocktake_code ~ '^PKK-[0-9]{6,}$'),
    submitted_by uuid NOT NULL REFERENCES public.internal_accounts(id) ON DELETE RESTRICT,
    submitted_at timestamptz NOT NULL DEFAULT now(),
    reason varchar(200) NOT NULL CHECK (length(btrim(reason)) >= 3),
    request_key varchar(128) NOT NULL UNIQUE,
    status varchar(16) NOT NULL DEFAULT 'PENDING',
    reviewed_by uuid REFERENCES public.internal_accounts(id) ON DELETE RESTRICT,
    reviewed_at timestamptz,
    review_note varchar(200),
    CONSTRAINT stocktakes_decision_check CHECK (
        (status = 'PENDING' AND reviewed_by IS NULL AND reviewed_at IS NULL AND review_note IS NULL)
        OR (status IN ('APPROVED', 'REJECTED')
            AND reviewed_by IS NOT NULL AND reviewed_by <> submitted_by
            AND reviewed_at IS NOT NULL AND reviewed_at >= submitted_at
            AND (status <> 'REJECTED' OR length(btrim(coalesce(review_note, ''))) >= 3))
    )
);
CREATE TRIGGER stocktakes_immutable_code BEFORE UPDATE OF stocktake_code ON public.stocktakes
    FOR EACH ROW WHEN (OLD.stocktake_code IS DISTINCT FROM NEW.stocktake_code)
    EXECUTE FUNCTION public.reject_lookup_code_change();
CREATE INDEX stocktakes_submitter_idx ON public.stocktakes (submitted_by, submitted_at, id);
CREATE INDEX stocktakes_status_idx ON public.stocktakes (status, submitted_at, id);

-- C09 · chi_tiet_kiem_ke
CREATE TABLE public.stocktake_items (
    stocktake_id uuid NOT NULL REFERENCES public.stocktakes(id) ON DELETE RESTRICT,
    variant_id text NOT NULL REFERENCES public.inventories(variant_id) ON DELETE RESTRICT,
    expected_version integer NOT NULL CHECK (expected_version >= 1),
    on_hand integer NOT NULL,
    reserved integer NOT NULL,
    counted_on_hand integer NOT NULL,
    PRIMARY KEY (stocktake_id, variant_id),
    CONSTRAINT stocktake_items_balance_check CHECK (
        reserved >= 0 AND on_hand >= reserved AND counted_on_hand >= reserved
        AND counted_on_hand::bigint - on_hand BETWEEN -100000 AND 100000
    )
);
CREATE INDEX stocktake_items_variant_idx ON public.stocktake_items (variant_id);

-- C05 · Chỉ một biến động ADJUST cho đúng dòng SKU của một phiếu.
ALTER TABLE public.stock_movements
    ADD COLUMN stocktake_id uuid,
    ADD CONSTRAINT stock_movements_stocktake_fkey FOREIGN KEY (stocktake_id, variant_id)
        REFERENCES public.stocktake_items(stocktake_id, variant_id) ON DELETE RESTRICT,
    ADD CONSTRAINT stock_movements_stocktake_check CHECK (stocktake_id IS NULL OR kind = 'ADJUST');
CREATE UNIQUE INDEX stock_movements_stocktake_uidx ON public.stock_movements (stocktake_id, variant_id)
    WHERE stocktake_id IS NOT NULL;
    """)


def downgrade() -> None:
    op.execute("""
        LOCK TABLE public.stocktakes IN ACCESS EXCLUSIVE MODE;
        DO $$
        BEGIN
            IF EXISTS (SELECT FROM public.stocktakes) THEN
                RAISE EXCEPTION 'Cannot downgrade: preserve stocktakes and decisions';
            END IF;
        END $$;
        ALTER TABLE public.stock_movements DROP COLUMN stocktake_id;
        DROP TABLE public.stocktake_items;
        DROP TABLE public.stocktakes;
        DROP SEQUENCE public.seq_stocktake_code;
    """)
