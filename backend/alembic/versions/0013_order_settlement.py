"""Verified COD receipts, delivery events and full Stripe refunds."""

from alembic import op

revision = "0013_order_settlement"
down_revision = "0012_customer_notifications"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("""
    ALTER TABLE public.orders DROP CONSTRAINT orders_status_check,
        ADD CONSTRAINT orders_status_check CHECK (status IN ('PENDING_PAYMENT', 'CONFIRMED', 'PREPARING', 'SHIPPING', 'COMPLETED', 'CANCELLED', 'EXPIRED', 'RETURNED'));
    ALTER TABLE public.order_status_history
        ADD COLUMN internal_note varchar(255),
        ADD COLUMN event_kind varchar(32),
        ADD COLUMN event_id uuid UNIQUE,
        ADD COLUMN details jsonb;
    ALTER TABLE public.payments
        DROP CONSTRAINT payments_provider_check,
        DROP CONSTRAINT payments_status_check,
        ADD CONSTRAINT payments_provider_check CHECK (provider IN ('STRIPE','COD')),
        ADD CONSTRAINT payments_status_check CHECK (status IN ('CREATING', 'PENDING', 'PROCESSING', 'SUCCEEDED', 'FAILED', 'EXPIRED', 'CANCELLED', 'REVIEW_REQUIRED', 'REFUNDED')),
        ADD CONSTRAINT payments_cod_check CHECK (provider <> 'COD' OR (
        status = 'SUCCEEDED' AND paid_at IS NOT NULL AND paid_amount IS NOT NULL
        AND paid_amount = expected_amount AND session_id IS NULL AND intent_id IS NULL
    ));
    CREATE TABLE public.payment_refunds (
    payment_id uuid PRIMARY KEY REFERENCES public.payments(id) ON DELETE RESTRICT,
    requested_by uuid NOT NULL REFERENCES public.internal_accounts(id) ON DELETE RESTRICT,
    idempotency_key varchar(128) NOT NULL UNIQUE,
    amount bigint NOT NULL CHECK (amount > 0),
    reason varchar(255) NOT NULL,
    refund_id varchar(255) UNIQUE,
    status varchar(24) NOT NULL CHECK (status IN ('REQUESTED','REVIEW_REQUIRED','FAILED','REFUNDED')),
    history jsonb NOT NULL,
    created_at timestamptz DEFAULT now() NOT NULL,
    updated_at timestamptz DEFAULT now() NOT NULL,
    CHECK (status <> 'REFUNDED' OR refund_id IS NOT NULL)
);
    """)


def downgrade() -> None:
    op.execute("""
    DO $$
    BEGIN
        IF EXISTS (SELECT FROM public.payment_refunds)
            OR EXISTS (SELECT FROM public.payments WHERE provider='COD' OR status='REFUNDED')
            OR EXISTS (SELECT FROM public.order_status_history WHERE internal_note IS NOT NULL
                OR event_kind IS NOT NULL OR event_id IS NOT NULL OR details IS NOT NULL)
        THEN RAISE EXCEPTION 'Cannot downgrade: preserve settlement and delivery records';
        END IF;
    END $$;
    ALTER TABLE public.orders DROP CONSTRAINT orders_status_check,
        ADD CONSTRAINT orders_status_check CHECK (status IN ('PENDING_PAYMENT', 'CONFIRMED', 'PREPARING', 'SHIPPING', 'COMPLETED', 'CANCELLED', 'EXPIRED'));
    DROP TABLE public.payment_refunds;
    ALTER TABLE public.payments
        DROP CONSTRAINT payments_cod_check,
        DROP CONSTRAINT payments_provider_check,
        DROP CONSTRAINT payments_status_check,
        ADD CONSTRAINT payments_provider_check CHECK (provider IN ('STRIPE')),
        ADD CONSTRAINT payments_status_check CHECK (status IN ('CREATING', 'PENDING', 'PROCESSING', 'SUCCEEDED', 'FAILED', 'EXPIRED', 'CANCELLED', 'REVIEW_REQUIRED'));
    ALTER TABLE public.order_status_history
        DROP COLUMN internal_note, DROP COLUMN event_kind, DROP COLUMN event_id, DROP COLUMN details;
    """)
