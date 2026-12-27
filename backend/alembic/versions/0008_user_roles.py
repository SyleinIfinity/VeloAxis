"""Add STAFF foundation while preserving legacy admin authorization.

Revision ID: 0008
Revises: 0007
"""

from alembic import op

revision = "0008"
down_revision = "0007"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("""
        -- 0006 bootstraps from the current SQL snapshot. A fresh install can
        -- therefore already have this column/constraint; existing 0007 cannot.
        ALTER TABLE public.users ADD COLUMN IF NOT EXISTS role varchar(20) NOT NULL DEFAULT 'CUSTOMER';
        UPDATE public.users SET role='ADMIN' WHERE admin;
        DO $$ BEGIN
          IF NOT EXISTS (SELECT 1 FROM pg_constraint
                         WHERE conrelid='public.users'::regclass AND conname='users_role_check') THEN
            ALTER TABLE public.users ADD CONSTRAINT users_role_check
              CHECK (role IN ('CUSTOMER','STAFF','ADMIN') AND (role <> 'ADMIN' OR admin));
          END IF;
        END $$;
    """)


def downgrade() -> None:
    # Refuse to silently turn an existing staff member into a customer.
    op.execute("""
        DO $$ BEGIN
          IF EXISTS (SELECT 1 FROM public.users WHERE role='STAFF' AND NOT admin) THEN
            RAISE EXCEPTION 'Reassign STAFF accounts before downgrading 0008';
          END IF;
        END $$;
        ALTER TABLE public.users DROP CONSTRAINT users_role_check;
        ALTER TABLE public.users DROP COLUMN role;
    """)
