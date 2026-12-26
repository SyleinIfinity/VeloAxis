"""Standardize catalog schema and add voucher promotion tables.

Revision ID: 0007
Revises: 0006
Create Date: 2026-12-26 12:45:00+07:00
"""

from __future__ import annotations

from collections.abc import Sequence

from alembic import op

revision: str = "0007"
down_revision: str | None = "0006"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    # ------------------------------------------------------------------
    # 1. Standardize Catalog tables (categories, brands, products,
    #    product_variants, inventories) while keeping existing columns
    #    and views (variants, order_details) backward-compatible.
    # ------------------------------------------------------------------
    op.execute(
        """
        ALTER TABLE public.categories
            ADD COLUMN IF NOT EXISTS parent_id text,
            ADD COLUMN IF NOT EXISTS kind varchar(20) NOT NULL DEFAULT 'BIKE',
            ADD COLUMN IF NOT EXISTS slug varchar(180),
            ADD COLUMN IF NOT EXISTS description text,
            ADD COLUMN IF NOT EXISTS sort_order integer NOT NULL DEFAULT 0,
            ADD COLUMN IF NOT EXISTS is_active boolean NOT NULL DEFAULT true,
            ADD COLUMN IF NOT EXISTS version integer NOT NULL DEFAULT 1,
            ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now(),
            ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

        UPDATE public.categories
        SET slug = id
        WHERE slug IS NULL;

        UPDATE public.categories
        SET kind = 'ACCESSORY'
        WHERE id IN ('helmet', 'light', 'lock', 'pump', 'bottle', 'bag', 'gloves');

        ALTER TABLE public.categories
            ALTER COLUMN slug SET NOT NULL;

        DO $$
        BEGIN
            IF NOT EXISTS (
                SELECT 1 FROM pg_constraint WHERE conname = 'categories_parent_id_fkey'
            ) THEN
                ALTER TABLE public.categories
                    ADD CONSTRAINT categories_parent_id_fkey
                    FOREIGN KEY (parent_id) REFERENCES public.categories(id) ON DELETE RESTRICT;
            END IF;
            IF NOT EXISTS (
                SELECT 1 FROM pg_constraint WHERE conname = 'categories_kind_check'
            ) THEN
                ALTER TABLE public.categories
                    ADD CONSTRAINT categories_kind_check
                    CHECK (kind IN ('BIKE', 'ACCESSORY'));
            END IF;
            IF NOT EXISTS (
                SELECT 1 FROM pg_constraint WHERE conname = 'categories_version_check'
            ) THEN
                ALTER TABLE public.categories
                    ADD CONSTRAINT categories_version_check
                    CHECK (version >= 1);
            END IF;
            IF NOT EXISTS (
                SELECT 1 FROM pg_constraint WHERE conname = 'categories_slug_key'
            ) THEN
                ALTER TABLE public.categories
                    ADD CONSTRAINT categories_slug_key UNIQUE (slug);
            END IF;
        END $$;

        CREATE INDEX IF NOT EXISTS categories_parent_idx
            ON public.categories (parent_id);
        """
    )

    op.execute(
        """
        ALTER TABLE public.brands
            ADD COLUMN IF NOT EXISTS slug varchar(180),
            ADD COLUMN IF NOT EXISTS description text,
            ADD COLUMN IF NOT EXISTS country varchar(100),
            ADD COLUMN IF NOT EXISTS is_active boolean NOT NULL DEFAULT true,
            ADD COLUMN IF NOT EXISTS version integer NOT NULL DEFAULT 1,
            ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now(),
            ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

        UPDATE public.brands
        SET slug = id
        WHERE slug IS NULL;

        ALTER TABLE public.brands
            ALTER COLUMN slug SET NOT NULL;

        DO $$
        BEGIN
            IF NOT EXISTS (
                SELECT 1 FROM pg_constraint WHERE conname = 'brands_version_check'
            ) THEN
                ALTER TABLE public.brands
                    ADD CONSTRAINT brands_version_check
                    CHECK (version >= 1);
            END IF;
            IF NOT EXISTS (
                SELECT 1 FROM pg_constraint WHERE conname = 'brands_slug_key'
            ) THEN
                ALTER TABLE public.brands
                    ADD CONSTRAINT brands_slug_key UNIQUE (slug);
            END IF;
        END $$;
        """
    )

    op.execute(
        """
        ALTER TABLE public.products
            ADD COLUMN IF NOT EXISTS kind varchar(20) NOT NULL DEFAULT 'BIKE',
            ADD COLUMN IF NOT EXISTS slug varchar(220),
            ADD COLUMN IF NOT EXISTS model_name varchar(120),
            ADD COLUMN IF NOT EXISTS model_year smallint,
            ADD COLUMN IF NOT EXISTS short_description varchar(500),
            ADD COLUMN IF NOT EXISTS source_info jsonb,
            ADD COLUMN IF NOT EXISTS warranty_months integer,
            ADD COLUMN IF NOT EXISTS status varchar(20) NOT NULL DEFAULT 'ACTIVE',
            ADD COLUMN IF NOT EXISTS version integer NOT NULL DEFAULT 1,
            ADD COLUMN IF NOT EXISTS created_by uuid,
            ADD COLUMN IF NOT EXISTS updated_by uuid,
            ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now(),
            ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

        UPDATE public.products p
        SET slug = COALESCE(p.slug, p.id),
            kind = COALESCE(c.kind, p.kind)
        FROM public.categories c
        WHERE p.category = c.id;

        UPDATE public.products
        SET slug = id
        WHERE slug IS NULL;

        ALTER TABLE public.products
            ALTER COLUMN slug SET NOT NULL,
            ALTER COLUMN status SET DEFAULT 'DRAFT';

        DO $$
        BEGIN
            IF NOT EXISTS (
                SELECT 1 FROM pg_constraint WHERE conname = 'products_kind_check'
            ) THEN
                ALTER TABLE public.products
                    ADD CONSTRAINT products_kind_check
                    CHECK (kind IN ('BIKE', 'ACCESSORY'));
            END IF;
            IF NOT EXISTS (
                SELECT 1 FROM pg_constraint WHERE conname = 'products_status_check'
            ) THEN
                ALTER TABLE public.products
                    ADD CONSTRAINT products_status_check
                    CHECK (status IN ('DRAFT', 'ACTIVE', 'HIDDEN', 'DISCONTINUED'));
            END IF;
            IF NOT EXISTS (
                SELECT 1 FROM pg_constraint WHERE conname = 'products_warranty_months_check'
            ) THEN
                ALTER TABLE public.products
                    ADD CONSTRAINT products_warranty_months_check
                    CHECK (warranty_months IS NULL OR warranty_months >= 0);
            END IF;
            IF NOT EXISTS (
                SELECT 1 FROM pg_constraint WHERE conname = 'products_version_check'
            ) THEN
                ALTER TABLE public.products
                    ADD CONSTRAINT products_version_check
                    CHECK (version >= 1);
            END IF;
            IF NOT EXISTS (
                SELECT 1 FROM pg_constraint WHERE conname = 'products_slug_key'
            ) THEN
                ALTER TABLE public.products
                    ADD CONSTRAINT products_slug_key UNIQUE (slug);
            END IF;
            IF NOT EXISTS (
                SELECT 1 FROM pg_constraint WHERE conname = 'products_created_by_fkey'
            ) THEN
                ALTER TABLE public.products
                    ADD CONSTRAINT products_created_by_fkey
                    FOREIGN KEY (created_by) REFERENCES public.users(id) ON DELETE RESTRICT;
            END IF;
            IF NOT EXISTS (
                SELECT 1 FROM pg_constraint WHERE conname = 'products_updated_by_fkey'
            ) THEN
                ALTER TABLE public.products
                    ADD CONSTRAINT products_updated_by_fkey
                    FOREIGN KEY (updated_by) REFERENCES public.users(id) ON DELETE RESTRICT;
            END IF;
        END $$;

        CREATE INDEX IF NOT EXISTS products_kind_status_idx
            ON public.products (kind, status);
        CREATE INDEX IF NOT EXISTS products_category_status_idx
            ON public.products (category, status);
        CREATE INDEX IF NOT EXISTS products_brand_idx
            ON public.products (brand);
        """
    )

    op.execute(
        """
        ALTER TABLE public.product_variants
            ADD COLUMN IF NOT EXISTS sku varchar(80),
            ADD COLUMN IF NOT EXISTS option_values jsonb NOT NULL DEFAULT '{}'::jsonb,
            ADD COLUMN IF NOT EXISTS option_key varchar(255),
            ADD COLUMN IF NOT EXISTS specs jsonb NOT NULL DEFAULT '{}'::jsonb,
            ADD COLUMN IF NOT EXISTS list_price bigint,
            ADD COLUMN IF NOT EXISTS status varchar(20) NOT NULL DEFAULT 'ACTIVE',
            ADD COLUMN IF NOT EXISTS version integer NOT NULL DEFAULT 1,
            ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now(),
            ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

        UPDATE public.product_variants
        SET sku = COALESCE(sku, id),
            option_key = COALESCE(option_key, lower(btrim(color)) || '|' || lower(btrim(size))),
            list_price = COALESCE(list_price, GREATEST(original, price))
        WHERE sku IS NULL OR option_key IS NULL OR list_price IS NULL;

        ALTER TABLE public.product_variants
            ALTER COLUMN sku SET NOT NULL,
            ALTER COLUMN option_key SET NOT NULL,
            ALTER COLUMN list_price SET NOT NULL;

        DO $$
        BEGIN
            IF NOT EXISTS (
                SELECT 1 FROM pg_constraint WHERE conname = 'product_variants_sku_key'
            ) THEN
                ALTER TABLE public.product_variants
                    ADD CONSTRAINT product_variants_sku_key UNIQUE (sku);
            END IF;
            IF NOT EXISTS (
                SELECT 1 FROM pg_constraint WHERE conname = 'product_variants_product_option_key_key'
            ) THEN
                ALTER TABLE public.product_variants
                    ADD CONSTRAINT product_variants_product_option_key_key UNIQUE (product, option_key);
            END IF;
            IF NOT EXISTS (
                SELECT 1 FROM pg_constraint WHERE conname = 'product_variants_list_price_check'
            ) THEN
                ALTER TABLE public.product_variants
                    ADD CONSTRAINT product_variants_list_price_check CHECK (list_price > 0);
            END IF;
            IF NOT EXISTS (
                SELECT 1 FROM pg_constraint WHERE conname = 'product_variants_status_check'
            ) THEN
                ALTER TABLE public.product_variants
                    ADD CONSTRAINT product_variants_status_check
                    CHECK (status IN ('ACTIVE', 'HIDDEN', 'DISCONTINUED'));
            END IF;
            IF NOT EXISTS (
                SELECT 1 FROM pg_constraint WHERE conname = 'product_variants_version_check'
            ) THEN
                ALTER TABLE public.product_variants
                    ADD CONSTRAINT product_variants_version_check CHECK (version >= 1);
            END IF;
        END $$;

        CREATE INDEX IF NOT EXISTS product_variants_product_status_idx
            ON public.product_variants (product, status);
        CREATE INDEX IF NOT EXISTS product_variants_list_price_idx
            ON public.product_variants (list_price);
        """
    )

    op.execute(
        """
        ALTER TABLE public.inventories
            ADD COLUMN IF NOT EXISTS reserved integer NOT NULL DEFAULT 0,
            ADD COLUMN IF NOT EXISTS version integer NOT NULL DEFAULT 1,
            ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

        DO $$
        BEGIN
            IF NOT EXISTS (
                SELECT 1 FROM pg_constraint WHERE conname = 'inventories_reserved_check'
            ) THEN
                ALTER TABLE public.inventories
                    ADD CONSTRAINT inventories_reserved_check
                    CHECK (reserved >= 0 AND reserved <= stock);
            END IF;
            IF NOT EXISTS (
                SELECT 1 FROM pg_constraint WHERE conname = 'inventories_version_check'
            ) THEN
                ALTER TABLE public.inventories
                    ADD CONSTRAINT inventories_version_check CHECK (version >= 1);
            END IF;
        END $$;
        """
    )

    # ------------------------------------------------------------------
    # 2. Add Voucher / Promotions tables (v0.3)
    # ------------------------------------------------------------------
    op.execute(
        """
        CREATE TABLE IF NOT EXISTS public.voucher_programs (
            id uuid DEFAULT gen_random_uuid() NOT NULL,
            name varchar(160) NOT NULL,
            description text DEFAULT ''::text NOT NULL,
            discount_type varchar(20) NOT NULL,
            discount_value bigint NOT NULL,
            max_discount_amount bigint,
            min_spend_amount bigint DEFAULT 0 NOT NULL,
            scope_type varchar(20) DEFAULT 'ALL'::varchar NOT NULL,
            scope_ids jsonb DEFAULT '[]'::jsonb NOT NULL,
            version integer DEFAULT 1 NOT NULL,
            archived_at timestamptz,
            created_by uuid,
            created_at timestamptz DEFAULT now() NOT NULL,
            updated_at timestamptz DEFAULT now() NOT NULL,
            CONSTRAINT voucher_programs_pkey PRIMARY KEY (id),
            CONSTRAINT voucher_programs_discount_type_check
                CHECK (discount_type IN ('FIXED', 'PERCENT')),
            CONSTRAINT voucher_programs_discount_value_check
                CHECK (discount_value > 0),
            CONSTRAINT voucher_programs_discount_rule_check
                CHECK (
                    (discount_type = 'FIXED' AND max_discount_amount IS NULL)
                    OR (
                        discount_type = 'PERCENT'
                        AND discount_value <= 100
                        AND max_discount_amount IS NOT NULL
                        AND max_discount_amount > 0
                    )
                ),
            CONSTRAINT voucher_programs_min_spend_check
                CHECK (min_spend_amount >= 0),
            CONSTRAINT voucher_programs_scope_type_check
                CHECK (scope_type IN ('ALL', 'CATEGORY', 'PRODUCT', 'VARIANT')),
            CONSTRAINT voucher_programs_version_check
                CHECK (version >= 1),
            CONSTRAINT voucher_programs_created_by_fkey
                FOREIGN KEY (created_by) REFERENCES public.users(id) ON DELETE RESTRICT
        );

        CREATE TABLE IF NOT EXISTS public.voucher_releases (
            id uuid DEFAULT gen_random_uuid() NOT NULL,
            program_id uuid NOT NULL,
            code varchar(64),
            title varchar(160) NOT NULL,
            rule_snapshot jsonb NOT NULL,
            scope_snapshot jsonb NOT NULL,
            channel varchar(20) NOT NULL,
            starts_at timestamptz NOT NULL,
            ends_at timestamptz NOT NULL,
            quota integer NOT NULL,
            issued_count integer DEFAULT 0 NOT NULL,
            audience_filter jsonb,
            status varchar(20) DEFAULT 'DRAFT'::varchar NOT NULL,
            assigned_staff_id uuid,
            published_by uuid,
            published_at timestamptz,
            paused_reason text,
            ended_reason text,
            version integer DEFAULT 1 NOT NULL,
            created_at timestamptz DEFAULT now() NOT NULL,
            updated_at timestamptz DEFAULT now() NOT NULL,
            CONSTRAINT voucher_releases_pkey PRIMARY KEY (id),
            CONSTRAINT voucher_releases_channel_check
                CHECK (channel IN ('PUBLIC', 'TARGETED')),
            CONSTRAINT voucher_releases_window_check
                CHECK (starts_at < ends_at),
            CONSTRAINT voucher_releases_quota_check
                CHECK (quota > 0 AND issued_count >= 0 AND issued_count <= quota),
            CONSTRAINT voucher_releases_status_check
                CHECK (status IN ('DRAFT', 'SCHEDULED', 'ACTIVE', 'PAUSED', 'ENDED')),
            CONSTRAINT voucher_releases_version_check
                CHECK (version >= 1),
            CONSTRAINT voucher_releases_program_id_fkey
                FOREIGN KEY (program_id) REFERENCES public.voucher_programs(id) ON DELETE RESTRICT,
            CONSTRAINT voucher_releases_assigned_staff_id_fkey
                FOREIGN KEY (assigned_staff_id) REFERENCES public.users(id) ON DELETE RESTRICT,
            CONSTRAINT voucher_releases_published_by_fkey
                FOREIGN KEY (published_by) REFERENCES public.users(id) ON DELETE RESTRICT
        );

        CREATE UNIQUE INDEX IF NOT EXISTS voucher_releases_code_key
            ON public.voucher_releases (code)
            WHERE code IS NOT NULL;
        CREATE INDEX IF NOT EXISTS voucher_releases_channel_status_window_idx
            ON public.voucher_releases (channel, status, starts_at, ends_at);
        CREATE INDEX IF NOT EXISTS voucher_releases_program_idx
            ON public.voucher_releases (program_id);
        CREATE INDEX IF NOT EXISTS voucher_releases_staff_idx
            ON public.voucher_releases (assigned_staff_id)
            WHERE assigned_staff_id IS NOT NULL;

        CREATE TABLE IF NOT EXISTS public.voucher_recipients (
            id uuid DEFAULT gen_random_uuid() NOT NULL,
            release_id uuid NOT NULL,
            customer_id uuid NOT NULL,
            selected_by uuid,
            selected_at timestamptz DEFAULT now() NOT NULL,
            status varchar(20) DEFAULT 'SELECTED'::varchar NOT NULL,
            reason text,
            CONSTRAINT voucher_recipients_pkey PRIMARY KEY (id),
            CONSTRAINT voucher_recipients_release_customer_key
                UNIQUE (release_id, customer_id),
            CONSTRAINT voucher_recipients_status_check
                CHECK (status IN ('SELECTED', 'GRANTED', 'SKIPPED', 'FAILED')),
            CONSTRAINT voucher_recipients_release_id_fkey
                FOREIGN KEY (release_id) REFERENCES public.voucher_releases(id) ON DELETE RESTRICT,
            CONSTRAINT voucher_recipients_customer_id_fkey
                FOREIGN KEY (customer_id) REFERENCES public.users(id) ON DELETE RESTRICT,
            CONSTRAINT voucher_recipients_selected_by_fkey
                FOREIGN KEY (selected_by) REFERENCES public.users(id) ON DELETE RESTRICT
        );

        CREATE TABLE IF NOT EXISTS public.user_vouchers (
            id uuid DEFAULT gen_random_uuid() NOT NULL,
            release_id uuid NOT NULL,
            customer_id uuid NOT NULL,
            issued_at timestamptz DEFAULT now() NOT NULL,
            expires_at timestamptz NOT NULL,
            status varchar(20) DEFAULT 'AVAILABLE'::varchar NOT NULL,
            CONSTRAINT user_vouchers_pkey PRIMARY KEY (id),
            CONSTRAINT user_vouchers_release_customer_key
                UNIQUE (release_id, customer_id),
            CONSTRAINT user_vouchers_status_check
                CHECK (status IN ('AVAILABLE', 'HELD', 'USED', 'EXPIRED')),
            CONSTRAINT user_vouchers_expiry_check
                CHECK (expires_at > issued_at),
            CONSTRAINT user_vouchers_release_id_fkey
                FOREIGN KEY (release_id) REFERENCES public.voucher_releases(id) ON DELETE RESTRICT,
            CONSTRAINT user_vouchers_customer_id_fkey
                FOREIGN KEY (customer_id) REFERENCES public.users(id) ON DELETE RESTRICT
        );

        CREATE INDEX IF NOT EXISTS user_vouchers_customer_status_idx
            ON public.user_vouchers (customer_id, status, expires_at);
        CREATE INDEX IF NOT EXISTS user_vouchers_release_status_idx
            ON public.user_vouchers (release_id, status);

        CREATE TABLE IF NOT EXISTS public.voucher_redemptions (
            id uuid DEFAULT gen_random_uuid() NOT NULL,
            voucher_id uuid NOT NULL,
            order_id uuid NOT NULL,
            amount bigint NOT NULL,
            state varchar(20) DEFAULT 'HELD'::varchar NOT NULL,
            held_at timestamptz DEFAULT now() NOT NULL,
            released_at timestamptz,
            used_at timestamptz,
            CONSTRAINT voucher_redemptions_pkey PRIMARY KEY (id),
            CONSTRAINT voucher_redemptions_order_id_key UNIQUE (order_id),
            CONSTRAINT voucher_redemptions_amount_check CHECK (amount >= 0),
            CONSTRAINT voucher_redemptions_state_check
                CHECK (state IN ('HELD', 'USED', 'RELEASED')),
            CONSTRAINT voucher_redemptions_terminal_check
                CHECK (NOT (released_at IS NOT NULL AND used_at IS NOT NULL)),
            CONSTRAINT voucher_redemptions_voucher_id_fkey
                FOREIGN KEY (voucher_id) REFERENCES public.user_vouchers(id) ON DELETE RESTRICT,
            CONSTRAINT voucher_redemptions_order_id_fkey
                FOREIGN KEY (order_id) REFERENCES public.orders(id) ON DELETE RESTRICT
        );

        CREATE UNIQUE INDEX IF NOT EXISTS voucher_redemptions_one_active_per_voucher_idx
            ON public.voucher_redemptions (voucher_id)
            WHERE state IN ('HELD', 'USED');
        """
    )

    # ------------------------------------------------------------------
    # 3. Extend orders & email_outbox for voucher snapshots & VOUCHER_GRANTED
    # ------------------------------------------------------------------
    op.execute(
        """
        ALTER TABLE public.orders
            ADD COLUMN IF NOT EXISTS subtotal_amount bigint,
            ADD COLUMN IF NOT EXISTS discount_amount bigint NOT NULL DEFAULT 0,
            ADD COLUMN IF NOT EXISTS shipping_fee bigint NOT NULL DEFAULT 0,
            ADD COLUMN IF NOT EXISTS voucher_snapshot jsonb,
            ADD COLUMN IF NOT EXISTS customer_email varchar(254),
            ADD COLUMN IF NOT EXISTS assigned_staff_id uuid,
            ADD COLUMN IF NOT EXISTS version integer NOT NULL DEFAULT 1;

        UPDATE public.orders
        SET subtotal_amount = total
        WHERE subtotal_amount IS NULL;

        ALTER TABLE public.orders
            ALTER COLUMN subtotal_amount SET NOT NULL;

        DO $$
        BEGIN
            IF NOT EXISTS (
                SELECT 1 FROM pg_constraint WHERE conname = 'orders_subtotal_amount_check'
            ) THEN
                ALTER TABLE public.orders
                    ADD CONSTRAINT orders_subtotal_amount_check CHECK (subtotal_amount > 0);
            END IF;
            IF NOT EXISTS (
                SELECT 1 FROM pg_constraint WHERE conname = 'orders_discount_amount_check'
            ) THEN
                ALTER TABLE public.orders
                    ADD CONSTRAINT orders_discount_amount_check CHECK (discount_amount >= 0);
            END IF;
            IF NOT EXISTS (
                SELECT 1 FROM pg_constraint WHERE conname = 'orders_shipping_fee_check'
            ) THEN
                ALTER TABLE public.orders
                    ADD CONSTRAINT orders_shipping_fee_check CHECK (shipping_fee >= 0);
            END IF;
            IF NOT EXISTS (
                SELECT 1 FROM pg_constraint WHERE conname = 'orders_amounts_check'
            ) THEN
                ALTER TABLE public.orders
                    ADD CONSTRAINT orders_amounts_check
                    CHECK (
                        discount_amount <= subtotal_amount
                        AND total = subtotal_amount - discount_amount + shipping_fee
                    );
            END IF;
            IF NOT EXISTS (
                SELECT 1 FROM pg_constraint WHERE conname = 'orders_version_check'
            ) THEN
                ALTER TABLE public.orders
                    ADD CONSTRAINT orders_version_check CHECK (version >= 1);
            END IF;
            IF NOT EXISTS (
                SELECT 1 FROM pg_constraint WHERE conname = 'orders_assigned_staff_id_fkey'
            ) THEN
                ALTER TABLE public.orders
                    ADD CONSTRAINT orders_assigned_staff_id_fkey
                    FOREIGN KEY (assigned_staff_id) REFERENCES public.users(id) ON DELETE RESTRICT;
            END IF;
        END $$;

        CREATE INDEX IF NOT EXISTS orders_assigned_staff_idx
            ON public.orders (assigned_staff_id)
            WHERE assigned_staff_id IS NOT NULL;
        """
    )

    op.execute(
        """
        ALTER TABLE public.email_outbox
            ALTER COLUMN order_id DROP NOT NULL,
            ADD COLUMN IF NOT EXISTS event_type varchar(40) NOT NULL DEFAULT 'ORDER_CONFIRMED',
            ADD COLUMN IF NOT EXISTS dedup_key varchar(160),
            ADD COLUMN IF NOT EXISTS payload jsonb NOT NULL DEFAULT '{}'::jsonb,
            ADD COLUMN IF NOT EXISTS voucher_id uuid,
            ADD COLUMN IF NOT EXISTS environment varchar(20) NOT NULL DEFAULT 'dev',
            ADD COLUMN IF NOT EXISTS mail_mode varchar(20) NOT NULL DEFAULT 'LIVE',
            ADD COLUMN IF NOT EXISTS provider_message_id varchar(255),
            ADD COLUMN IF NOT EXISTS accepted_at timestamptz,
            ADD COLUMN IF NOT EXISTS last_error_code varchar(80),
            ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now(),
            ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

        DO $$
        BEGIN
            IF NOT EXISTS (
                SELECT 1 FROM pg_constraint WHERE conname = 'email_outbox_voucher_id_fkey'
            ) THEN
                ALTER TABLE public.email_outbox
                    ADD CONSTRAINT email_outbox_voucher_id_fkey
                    FOREIGN KEY (voucher_id) REFERENCES public.user_vouchers(id) ON DELETE RESTRICT;
            END IF;
        END $$;

        CREATE UNIQUE INDEX IF NOT EXISTS email_outbox_dedup_key_idx
            ON public.email_outbox (dedup_key)
            WHERE dedup_key IS NOT NULL;
        """
    )


def downgrade() -> None:
    raise NotImplementedError(
        "Downgrading 0007 is disabled to protect production/shared catalog and voucher history."
    )
