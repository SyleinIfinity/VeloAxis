-- VeloAxis Lab · PostgreSQL · Alembic 0008
-- Dùng một lần cho database UTF-8 trống, có sẵn schema public.
-- Trong DBeaver, chọn đúng database và chạy toàn bộ tệp bằng Execute SQL Script.
-- Tài khoản cần USAGE và CREATE trên schema public. Dừng và ROLLBACK nếu có lỗi.
-- Chỉ khởi tạo cấu trúc và phiên bản Alembic. Không tạo database, role hay dữ liệu mẫu.

BEGIN;
SET LOCAL search_path = pg_catalog, public;
SET LOCAL standard_conforming_strings = on;

-- Phiên bản schema

CREATE TABLE public.alembic_version (
    version_num character varying(32) NOT NULL
);

-- Tài khoản, xác thực, sổ địa chỉ và nhật ký

CREATE TABLE public.users (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    username text NOT NULL,
    password text,
    name text DEFAULT NULL,
    email text,
    phone text DEFAULT ''::text NOT NULL,
    admin boolean DEFAULT false NOT NULL,
    role character varying(20) DEFAULT 'CUSTOMER' NOT NULL,
    verified boolean DEFAULT false NOT NULL,
    avatar uuid,
    CONSTRAINT verified_has_email CHECK (((NOT verified) OR (email IS NOT NULL))),
    CONSTRAINT users_role_check CHECK (role IN ('CUSTOMER','STAFF','ADMIN') AND (role <> 'ADMIN' OR admin))
);

CREATE TABLE public.social_identities (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    provider text NOT NULL,
    subject text NOT NULL,
    CONSTRAINT social_identities_provider_check CHECK ((provider = ANY (ARRAY['google'::text, 'facebook'::text])))
);

CREATE TABLE public.auth_sessions (
    token text NOT NULL,
    owner uuid NOT NULL,
    expires timestamp with time zone DEFAULT (now() + '12:00:00'::interval) NOT NULL
);

CREATE TABLE public.auth_challenges (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid,
    kind text NOT NULL,
    token_hash text NOT NULL,
    expires timestamp with time zone NOT NULL,
    used_at timestamp with time zone,
    context jsonb
);

CREATE TABLE public.user_addresses (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    owner uuid NOT NULL,
    address text NOT NULL,
    address_line text,
    province_code text,
    ward_code text,
    is_default boolean DEFAULT false NOT NULL,
    created timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT user_addresses_address_check CHECK ((btrim(address) <> ''::text)),
    CONSTRAINT user_addresses_check CHECK ((num_nonnulls(address_line, province_code, ward_code) = ANY (ARRAY[0, 3]))),
    CONSTRAINT user_addresses_province_code_check CHECK ((province_code ~ '^[0-9]{2}$'::text)),
    CONSTRAINT user_addresses_ward_code_check CHECK ((ward_code ~ '^[0-9]{5}$'::text))
);

CREATE TABLE public.audit_logs (
    id bigint NOT NULL,
    actor uuid NOT NULL,
    action text NOT NULL,
    entity text NOT NULL,
    created timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE public.audit_logs ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.audit_logs_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);

-- Hình ảnh, danh mục và sản phẩm

CREATE TABLE public.media_assets (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    bucket text NOT NULL,
    object_key text NOT NULL,
    kind text DEFAULT 'product'::text NOT NULL,
    generation text,
    original_filename character varying(255),
    content_type character varying(100),
    size_bytes bigint,
    width integer,
    height integer,
    checksum character varying(128),
    purpose character varying(20) DEFAULT 'PRODUCT'::character varying NOT NULL,
    target_id text,
    visibility character varying(20) DEFAULT 'PUBLIC_CATALOG'::character varying NOT NULL,
    status character varying(20) DEFAULT 'READY'::character varying NOT NULL,
    uploaded_by uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    deleted_at timestamp with time zone,
    CONSTRAINT media_assets_size_bytes_check CHECK (((size_bytes IS NULL) OR (size_bytes > 0))),
    CONSTRAINT media_assets_width_check CHECK (((width IS NULL) OR (width > 0))),
    CONSTRAINT media_assets_height_check CHECK (((height IS NULL) OR (height > 0))),
    CONSTRAINT media_assets_purpose_check CHECK (((purpose)::text = ANY ((ARRAY['AVATAR'::character varying, 'CATEGORY'::character varying, 'PRODUCT'::character varying, 'BRAND'::character varying])::text[]))),
    CONSTRAINT media_assets_visibility_check CHECK (((visibility)::text = ANY ((ARRAY['PRIVATE'::character varying, 'PUBLIC_CATALOG'::character varying])::text[]))),
    CONSTRAINT media_assets_status_check CHECK (((status)::text = ANY ((ARRAY['PENDING'::character varying, 'READY'::character varying, 'FAILED'::character varying, 'DELETE_PENDING'::character varying, 'DELETED'::character varying])::text[])))
);

CREATE TABLE public.brands (
    id text NOT NULL,
    name text NOT NULL,
    logo_asset_id uuid,
    slug character varying(180) NOT NULL,
    description text,
    country character varying(100),
    is_active boolean DEFAULT true NOT NULL,
    version integer DEFAULT 1 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT brands_version_check CHECK ((version >= 1))
);

CREATE TABLE public.categories (
    id text NOT NULL,
    name text NOT NULL,
    cover uuid,
    parent_id text,
    kind character varying(20) DEFAULT 'BIKE'::character varying NOT NULL,
    slug character varying(180) NOT NULL,
    description text,
    sort_order integer DEFAULT 0 NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    version integer DEFAULT 1 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT categories_kind_check CHECK (((kind)::text = ANY ((ARRAY['BIKE'::character varying, 'ACCESSORY'::character varying])::text[]))),
    CONSTRAINT categories_version_check CHECK ((version >= 1))
);

CREATE TABLE public.products (
    id text NOT NULL,
    name text NOT NULL,
    category text NOT NULL,
    description text NOT NULL,
    specs jsonb NOT NULL,
    brand text,
    kind character varying(20) DEFAULT 'BIKE'::character varying NOT NULL,
    slug character varying(220) NOT NULL,
    model_name character varying(120),
    model_year smallint,
    short_description character varying(500),
    source_info jsonb,
    warranty_months integer,
    status character varying(20) DEFAULT 'DRAFT'::character varying NOT NULL,
    version integer DEFAULT 1 NOT NULL,
    created_by uuid,
    updated_by uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT products_kind_check CHECK (((kind)::text = ANY ((ARRAY['BIKE'::character varying, 'ACCESSORY'::character varying])::text[]))),
    CONSTRAINT products_status_check CHECK (((status)::text = ANY ((ARRAY['DRAFT'::character varying, 'ACTIVE'::character varying, 'HIDDEN'::character varying, 'DISCONTINUED'::character varying])::text[]))),
    CONSTRAINT products_version_check CHECK ((version >= 1)),
    CONSTRAINT products_warranty_months_check CHECK (((warranty_months IS NULL) OR (warranty_months >= 0)))
);

CREATE TABLE public.product_variants (
    id text NOT NULL,
    product text NOT NULL,
    color text NOT NULL,
    size text NOT NULL,
    image text NOT NULL,
    price bigint NOT NULL,
    original bigint NOT NULL,
    image_asset_id uuid,
    sku character varying(80) NOT NULL,
    option_values jsonb DEFAULT '{}'::jsonb NOT NULL,
    option_key character varying(255) NOT NULL,
    specs jsonb DEFAULT '{}'::jsonb NOT NULL,
    list_price bigint NOT NULL,
    status character varying(20) DEFAULT 'ACTIVE'::character varying NOT NULL,
    version integer DEFAULT 1 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT product_variants_check CHECK ((original >= price)),
    CONSTRAINT product_variants_list_price_check CHECK ((list_price > 0)),
    CONSTRAINT product_variants_price_check CHECK ((price > 0)),
    CONSTRAINT product_variants_status_check CHECK (((status)::text = ANY ((ARRAY['ACTIVE'::character varying, 'HIDDEN'::character varying, 'DISCONTINUED'::character varying])::text[]))),
    CONSTRAINT product_variants_version_check CHECK ((version >= 1))
);

CREATE TABLE public.product_images (
    product text NOT NULL,
    asset uuid NOT NULL,
    priority integer DEFAULT 0 NOT NULL,
    variant_id text,
    alt_text character varying(255),
    is_primary boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE public.favorites (
    owner uuid NOT NULL,
    sku text NOT NULL,
    created timestamp with time zone DEFAULT now() NOT NULL
);

-- Kho và giữ hàng

CREATE TABLE public.inventories (
    id text NOT NULL,
    stock integer NOT NULL,
    reserved integer DEFAULT 0 NOT NULL,
    version integer DEFAULT 1 NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT inventories_reserved_check CHECK (((reserved >= 0) AND (reserved <= stock))),
    CONSTRAINT inventories_stock_check CHECK ((stock >= 0)),
    CONSTRAINT inventories_version_check CHECK ((version >= 1))
);

CREATE TABLE public.inventory_reservations (
    order_id uuid NOT NULL,
    sku text NOT NULL,
    state text DEFAULT 'held'::text NOT NULL,
    CONSTRAINT inventory_reservations_state_check CHECK ((state = ANY (ARRAY['held'::text, 'sold'::text, 'released'::text])))
);

CREATE TABLE public.stock_movements (
    id bigint NOT NULL,
    sku text NOT NULL,
    delta integer NOT NULL,
    reason text NOT NULL,
    order_id uuid,
    created timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE public.stock_movements ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.stock_movements_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);

-- Đơn hàng và thanh toán

CREATE TABLE public.orders (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    owner uuid NOT NULL,
    code bigint NOT NULL,
    created timestamp with time zone DEFAULT now() NOT NULL,
    expires timestamp with time zone DEFAULT (now() + '00:35:00'::interval),
    state text DEFAULT 'pending'::text NOT NULL,
    recipient text NOT NULL,
    address text NOT NULL,
    phone text NOT NULL,
    total bigint NOT NULL,
    request_id uuid NOT NULL,
    payment_method text DEFAULT 'stripe'::text NOT NULL,
    stripe_mode text DEFAULT 'mock'::text,
    subtotal_amount bigint NOT NULL,
    discount_amount bigint DEFAULT 0 NOT NULL,
    shipping_fee bigint DEFAULT 0 NOT NULL,
    voucher_snapshot jsonb,
    customer_email character varying(254),
    assigned_staff_id uuid,
    version integer DEFAULT 1 NOT NULL,
    CONSTRAINT order_payment_flow CHECK (
        (((payment_method = 'stripe'::text)
            AND (stripe_mode IS NOT NULL)
            AND (stripe_mode = ANY (ARRAY['mock'::text, 'test'::text]))
            AND (expires IS NOT NULL)
            AND (state = ANY (ARRAY['pending'::text, 'paid'::text, 'shipping'::text, 'completed'::text, 'cancelled'::text, 'expired'::text])))
        OR ((payment_method = 'cod'::text)
            AND (stripe_mode IS NULL)
            AND (expires IS NULL)
            AND (state = ANY (ARRAY['confirmed'::text, 'shipping'::text, 'completed'::text, 'cancelled'::text]))))
    ),
    CONSTRAINT orders_amounts_check CHECK (((discount_amount <= subtotal_amount) AND (total = ((subtotal_amount - discount_amount) + shipping_fee)))),
    CONSTRAINT orders_discount_amount_check CHECK ((discount_amount >= 0)),
    CONSTRAINT orders_shipping_fee_check CHECK ((shipping_fee >= 0)),
    CONSTRAINT orders_subtotal_amount_check CHECK ((subtotal_amount > 0)),
    CONSTRAINT orders_total_check CHECK ((total > 0)),
    CONSTRAINT orders_version_check CHECK ((version >= 1))
);

ALTER TABLE public.orders ALTER COLUMN code ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.orders_code_seq
    START WITH 20261
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);

CREATE TABLE public.order_items (
    order_id uuid NOT NULL,
    sku text NOT NULL,
    price bigint NOT NULL,
    qty integer NOT NULL,
    name text NOT NULL,
    color text NOT NULL,
    size text NOT NULL,
    image text NOT NULL,
    product text NOT NULL,
    image_asset_id uuid,
    CONSTRAINT order_items_price_check CHECK ((price > 0)),
    CONSTRAINT order_items_qty_check CHECK ((qty > 0))
);

CREATE TABLE public.order_status_history (
    id bigint NOT NULL,
    order_id uuid NOT NULL,
    state text NOT NULL,
    created timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE public.order_status_history ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.order_status_history_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);

CREATE TABLE public.payments (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    order_id uuid NOT NULL,
    amount bigint NOT NULL,
    status text DEFAULT 'pending'::text NOT NULL,
    session_id text,
    paid_at timestamp with time zone,
    CONSTRAINT payments_amount_check CHECK ((amount > 0))
);

CREATE TABLE public.payment_events (
    event_id text NOT NULL,
    payment_id uuid NOT NULL,
    kind text NOT NULL,
    created timestamp with time zone DEFAULT now() NOT NULL
);

-- Khuyến mãi (Voucher v0.3)

CREATE TABLE public.voucher_programs (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name character varying(160) NOT NULL,
    description text DEFAULT ''::text NOT NULL,
    discount_type character varying(20) NOT NULL,
    discount_value bigint NOT NULL,
    max_discount_amount bigint,
    min_spend_amount bigint DEFAULT 0 NOT NULL,
    scope_type character varying(20) DEFAULT 'ALL'::character varying NOT NULL,
    scope_ids jsonb DEFAULT '[]'::jsonb NOT NULL,
    version integer DEFAULT 1 NOT NULL,
    archived_at timestamp with time zone,
    created_by uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT voucher_programs_discount_rule_check CHECK ((((discount_type)::text = 'FIXED'::text) AND (max_discount_amount IS NULL)) OR (((discount_type)::text = 'PERCENT'::text) AND (discount_value <= 100) AND (max_discount_amount IS NOT NULL) AND (max_discount_amount > 0))),
    CONSTRAINT voucher_programs_discount_type_check CHECK (((discount_type)::text = ANY ((ARRAY['FIXED'::character varying, 'PERCENT'::character varying])::text[]))),
    CONSTRAINT voucher_programs_discount_value_check CHECK ((discount_value > 0)),
    CONSTRAINT voucher_programs_min_spend_check CHECK ((min_spend_amount >= 0)),
    CONSTRAINT voucher_programs_scope_type_check CHECK (((scope_type)::text = ANY ((ARRAY['ALL'::character varying, 'CATEGORY'::character varying, 'PRODUCT'::character varying, 'VARIANT'::character varying])::text[]))),
    CONSTRAINT voucher_programs_version_check CHECK ((version >= 1))
);

CREATE TABLE public.voucher_releases (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    program_id uuid NOT NULL,
    code character varying(64),
    title character varying(160) NOT NULL,
    rule_snapshot jsonb NOT NULL,
    scope_snapshot jsonb NOT NULL,
    channel character varying(20) NOT NULL,
    starts_at timestamp with time zone NOT NULL,
    ends_at timestamp with time zone NOT NULL,
    quota integer NOT NULL,
    issued_count integer DEFAULT 0 NOT NULL,
    audience_filter jsonb,
    status character varying(20) DEFAULT 'DRAFT'::character varying NOT NULL,
    assigned_staff_id uuid,
    published_by uuid,
    published_at timestamp with time zone,
    paused_reason text,
    ended_reason text,
    version integer DEFAULT 1 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT voucher_releases_channel_check CHECK (((channel)::text = ANY ((ARRAY['PUBLIC'::character varying, 'TARGETED'::character varying])::text[]))),
    CONSTRAINT voucher_releases_quota_check CHECK (((quota > 0) AND (issued_count >= 0) AND (issued_count <= quota))),
    CONSTRAINT voucher_releases_status_check CHECK (((status)::text = ANY ((ARRAY['DRAFT'::character varying, 'SCHEDULED'::character varying, 'ACTIVE'::character varying, 'PAUSED'::character varying, 'ENDED'::character varying])::text[]))),
    CONSTRAINT voucher_releases_version_check CHECK ((version >= 1)),
    CONSTRAINT voucher_releases_window_check CHECK ((starts_at < ends_at))
);

CREATE TABLE public.voucher_recipients (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    release_id uuid NOT NULL,
    customer_id uuid NOT NULL,
    selected_by uuid,
    selected_at timestamp with time zone DEFAULT now() NOT NULL,
    status character varying(20) DEFAULT 'SELECTED'::character varying NOT NULL,
    reason text,
    CONSTRAINT voucher_recipients_status_check CHECK (((status)::text = ANY ((ARRAY['SELECTED'::character varying, 'GRANTED'::character varying, 'SKIPPED'::character varying, 'FAILED'::character varying])::text[])))
);

CREATE TABLE public.user_vouchers (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    release_id uuid NOT NULL,
    customer_id uuid NOT NULL,
    issued_at timestamp with time zone DEFAULT now() NOT NULL,
    expires_at timestamp with time zone NOT NULL,
    status character varying(20) DEFAULT 'AVAILABLE'::character varying NOT NULL,
    CONSTRAINT user_vouchers_expiry_check CHECK ((expires_at > issued_at)),
    CONSTRAINT user_vouchers_status_check CHECK (((status)::text = ANY ((ARRAY['AVAILABLE'::character varying, 'HELD'::character varying, 'USED'::character varying, 'EXPIRED'::character varying])::text[])))
);

CREATE TABLE public.voucher_redemptions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    voucher_id uuid NOT NULL,
    order_id uuid NOT NULL,
    amount bigint NOT NULL,
    state character varying(20) DEFAULT 'HELD'::character varying NOT NULL,
    held_at timestamp with time zone DEFAULT now() NOT NULL,
    released_at timestamp with time zone,
    used_at timestamp with time zone,
    CONSTRAINT voucher_redemptions_amount_check CHECK ((amount >= 0)),
    CONSTRAINT voucher_redemptions_state_check CHECK (((state)::text = ANY ((ARRAY['HELD'::character varying, 'USED'::character varying, 'RELEASED'::character varying])::text[]))),
    CONSTRAINT voucher_redemptions_terminal_check CHECK ((NOT ((released_at IS NOT NULL) AND (used_at IS NOT NULL))))
);

-- Email và hội thoại

CREATE TABLE public.email_outbox (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    order_id uuid,
    recipient text NOT NULL,
    status text DEFAULT 'pending'::text NOT NULL,
    attempts integer DEFAULT 0 NOT NULL,
    available_at timestamp with time zone DEFAULT now() NOT NULL,
    lease_until timestamp with time zone,
    event_type character varying(40) DEFAULT 'ORDER_CONFIRMED'::character varying NOT NULL,
    dedup_key character varying(160),
    payload jsonb DEFAULT '{}'::jsonb NOT NULL,
    voucher_id uuid,
    environment character varying(20) DEFAULT 'dev'::character varying NOT NULL,
    mail_mode character varying(20) DEFAULT 'LIVE'::character varying NOT NULL,
    provider_message_id character varying(255),
    accepted_at timestamp with time zone,
    last_error_code character varying(80),
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE public.email_attempts (
    outbox_id uuid NOT NULL,
    num integer NOT NULL,
    status text NOT NULL,
    created timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE public.chat_sessions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    owner uuid NOT NULL,
    scope text NOT NULL,
    CONSTRAINT chat_sessions_scope_check CHECK ((scope = ANY (ARRAY['user'::text, 'admin'::text])))
);

CREATE TABLE public.chat_messages (
    id bigint NOT NULL,
    session_id uuid NOT NULL,
    role text NOT NULL,
    content text NOT NULL,
    created timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE public.chat_messages ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.chat_messages_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);

-- Khóa chính và ràng buộc duy nhất

ALTER TABLE ONLY public.alembic_version
    ADD CONSTRAINT alembic_version_pkc PRIMARY KEY (version_num);

ALTER TABLE ONLY public.audit_logs
    ADD CONSTRAINT audit_logs_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.auth_challenges
    ADD CONSTRAINT auth_challenges_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.auth_challenges
    ADD CONSTRAINT auth_challenges_token_hash_key UNIQUE (token_hash);

ALTER TABLE ONLY public.auth_sessions
    ADD CONSTRAINT auth_sessions_pkey PRIMARY KEY (token);

ALTER TABLE ONLY public.brands
    ADD CONSTRAINT brands_name_key UNIQUE (name);

ALTER TABLE ONLY public.brands
    ADD CONSTRAINT brands_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.brands
    ADD CONSTRAINT brands_slug_key UNIQUE (slug);

ALTER TABLE ONLY public.categories
    ADD CONSTRAINT categories_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.categories
    ADD CONSTRAINT categories_slug_key UNIQUE (slug);

ALTER TABLE ONLY public.chat_messages
    ADD CONSTRAINT chat_messages_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.chat_sessions
    ADD CONSTRAINT chat_sessions_owner_scope_key UNIQUE (owner, scope);

ALTER TABLE ONLY public.chat_sessions
    ADD CONSTRAINT chat_sessions_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.email_attempts
    ADD CONSTRAINT email_attempts_pkey PRIMARY KEY (outbox_id, num);

ALTER TABLE ONLY public.email_outbox
    ADD CONSTRAINT email_outbox_order_id_key UNIQUE (order_id);

ALTER TABLE ONLY public.email_outbox
    ADD CONSTRAINT email_outbox_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.favorites
    ADD CONSTRAINT favorites_pkey PRIMARY KEY (owner, sku);

ALTER TABLE ONLY public.inventories
    ADD CONSTRAINT inventories_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.inventory_reservations
    ADD CONSTRAINT inventory_reservations_pkey PRIMARY KEY (order_id, sku);

ALTER TABLE ONLY public.media_assets
    ADD CONSTRAINT media_assets_bucket_object_key_key UNIQUE (bucket, object_key);

ALTER TABLE ONLY public.media_assets
    ADD CONSTRAINT media_assets_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.order_items
    ADD CONSTRAINT order_items_pkey PRIMARY KEY (order_id, sku);

ALTER TABLE ONLY public.order_status_history
    ADD CONSTRAINT order_status_history_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.orders
    ADD CONSTRAINT orders_code_key UNIQUE (code);

ALTER TABLE ONLY public.orders
    ADD CONSTRAINT orders_owner_request_id_key UNIQUE (owner, request_id);

ALTER TABLE ONLY public.orders
    ADD CONSTRAINT orders_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.payment_events
    ADD CONSTRAINT payment_events_pkey PRIMARY KEY (event_id);

ALTER TABLE ONLY public.payments
    ADD CONSTRAINT payments_order_id_key UNIQUE (order_id);

ALTER TABLE ONLY public.payments
    ADD CONSTRAINT payments_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.payments
    ADD CONSTRAINT payments_session_id_key UNIQUE (session_id);

ALTER TABLE ONLY public.product_images
    ADD CONSTRAINT product_images_pkey PRIMARY KEY (product, asset);

ALTER TABLE ONLY public.product_variants
    ADD CONSTRAINT product_variants_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.product_variants
    ADD CONSTRAINT product_variants_product_color_size_key UNIQUE (product, color, size);

ALTER TABLE ONLY public.product_variants
    ADD CONSTRAINT product_variants_product_option_key_key UNIQUE (product, option_key);

ALTER TABLE ONLY public.product_variants
    ADD CONSTRAINT product_variants_sku_key UNIQUE (sku);

ALTER TABLE ONLY public.products
    ADD CONSTRAINT products_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.products
    ADD CONSTRAINT products_slug_key UNIQUE (slug);

ALTER TABLE ONLY public.voucher_programs
    ADD CONSTRAINT voucher_programs_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.voucher_releases
    ADD CONSTRAINT voucher_releases_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.voucher_recipients
    ADD CONSTRAINT voucher_recipients_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.voucher_recipients
    ADD CONSTRAINT voucher_recipients_release_customer_key UNIQUE (release_id, customer_id);

ALTER TABLE ONLY public.user_vouchers
    ADD CONSTRAINT user_vouchers_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.user_vouchers
    ADD CONSTRAINT user_vouchers_release_customer_key UNIQUE (release_id, customer_id);

ALTER TABLE ONLY public.voucher_redemptions
    ADD CONSTRAINT voucher_redemptions_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.voucher_redemptions
    ADD CONSTRAINT voucher_redemptions_order_id_key UNIQUE (order_id);

ALTER TABLE ONLY public.social_identities
    ADD CONSTRAINT social_identities_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.social_identities
    ADD CONSTRAINT social_identities_provider_subject_key UNIQUE (provider, subject);

ALTER TABLE ONLY public.social_identities
    ADD CONSTRAINT social_identities_user_id_provider_key UNIQUE (user_id, provider);

ALTER TABLE ONLY public.stock_movements
    ADD CONSTRAINT stock_movements_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.user_addresses
    ADD CONSTRAINT user_addresses_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_email_key UNIQUE (email);

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_username_key UNIQUE (username);

-- Chỉ mục bổ sung

CREATE INDEX addresses_by_owner ON public.user_addresses USING btree (owner, created DESC, id);

CREATE INDEX catalog_by_category ON public.products USING btree (category);

CREATE INDEX catalog_by_product ON public.product_variants USING btree (product);

CREATE INDEX expiration ON public.orders USING btree (expires) WHERE (state = 'pending'::text);

CREATE UNIQUE INDEX one_default_address ON public.user_addresses USING btree (owner) WHERE is_default;

CREATE INDEX outbox_due ON public.email_outbox USING btree (status, available_at);

CREATE INDEX user_orders ON public.orders USING btree (owner, created DESC);
CREATE INDEX orders_assigned_staff_idx ON public.orders USING btree (assigned_staff_id) WHERE (assigned_staff_id IS NOT NULL);
CREATE INDEX categories_parent_idx ON public.categories USING btree (parent_id);
CREATE INDEX products_kind_status_idx ON public.products USING btree (kind, status);
CREATE INDEX products_category_status_idx ON public.products USING btree (category, status);
CREATE INDEX products_brand_idx ON public.products USING btree (brand);
CREATE INDEX product_variants_product_status_idx ON public.product_variants USING btree (product, status);
CREATE INDEX product_variants_list_price_idx ON public.product_variants USING btree (list_price);
CREATE UNIQUE INDEX voucher_releases_code_key ON public.voucher_releases USING btree (code) WHERE (code IS NOT NULL);
CREATE INDEX voucher_releases_channel_status_window_idx ON public.voucher_releases USING btree (channel, status, starts_at, ends_at);
CREATE INDEX voucher_releases_program_idx ON public.voucher_releases USING btree (program_id);
CREATE INDEX voucher_releases_staff_idx ON public.voucher_releases USING btree (assigned_staff_id) WHERE (assigned_staff_id IS NOT NULL);
CREATE INDEX user_vouchers_customer_status_idx ON public.user_vouchers USING btree (customer_id, status, expires_at);
CREATE INDEX user_vouchers_release_status_idx ON public.user_vouchers USING btree (release_id, status);
CREATE UNIQUE INDEX voucher_redemptions_one_active_per_voucher_idx ON public.voucher_redemptions USING btree (voucher_id) WHERE ((state)::text = ANY ((ARRAY['HELD'::character varying, 'USED'::character varying])::text[]));
CREATE UNIQUE INDEX email_outbox_dedup_key_idx ON public.email_outbox USING btree (dedup_key) WHERE (dedup_key IS NOT NULL);

-- Khóa ngoại

ALTER TABLE ONLY public.audit_logs
    ADD CONSTRAINT audit_logs_actor_fkey FOREIGN KEY (actor) REFERENCES public.users(id);

ALTER TABLE ONLY public.auth_challenges
    ADD CONSTRAINT auth_challenges_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id);

ALTER TABLE ONLY public.auth_sessions
    ADD CONSTRAINT auth_sessions_owner_fkey FOREIGN KEY (owner) REFERENCES public.users(id);

ALTER TABLE ONLY public.categories
    ADD CONSTRAINT categories_cover_fkey FOREIGN KEY (cover) REFERENCES public.media_assets(id);

ALTER TABLE ONLY public.chat_messages
    ADD CONSTRAINT chat_messages_session_id_fkey FOREIGN KEY (session_id) REFERENCES public.chat_sessions(id);

ALTER TABLE ONLY public.chat_sessions
    ADD CONSTRAINT chat_sessions_owner_fkey FOREIGN KEY (owner) REFERENCES public.users(id);

ALTER TABLE ONLY public.email_attempts
    ADD CONSTRAINT email_attempts_outbox_id_fkey FOREIGN KEY (outbox_id) REFERENCES public.email_outbox(id);

ALTER TABLE ONLY public.email_outbox
    ADD CONSTRAINT email_outbox_order_id_fkey FOREIGN KEY (order_id) REFERENCES public.orders(id);

ALTER TABLE ONLY public.favorites
    ADD CONSTRAINT favorites_owner_fkey FOREIGN KEY (owner) REFERENCES public.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.favorites
    ADD CONSTRAINT favorites_sku_fkey FOREIGN KEY (sku) REFERENCES public.product_variants(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.inventories
    ADD CONSTRAINT inventories_id_fkey FOREIGN KEY (id) REFERENCES public.product_variants(id);

ALTER TABLE ONLY public.inventory_reservations
    ADD CONSTRAINT inventory_reservations_order_id_sku_fkey FOREIGN KEY (order_id, sku) REFERENCES public.order_items(order_id, sku);

ALTER TABLE ONLY public.order_items
    ADD CONSTRAINT order_items_order_id_fkey FOREIGN KEY (order_id) REFERENCES public.orders(id);

ALTER TABLE ONLY public.order_items
    ADD CONSTRAINT order_items_sku_fkey FOREIGN KEY (sku) REFERENCES public.product_variants(id);

ALTER TABLE ONLY public.order_status_history
    ADD CONSTRAINT order_status_history_order_id_fkey FOREIGN KEY (order_id) REFERENCES public.orders(id);

ALTER TABLE ONLY public.orders
    ADD CONSTRAINT orders_owner_fkey FOREIGN KEY (owner) REFERENCES public.users(id);

ALTER TABLE ONLY public.payment_events
    ADD CONSTRAINT payment_events_payment_id_fkey FOREIGN KEY (payment_id) REFERENCES public.payments(id);

ALTER TABLE ONLY public.payments
    ADD CONSTRAINT payments_order_id_fkey FOREIGN KEY (order_id) REFERENCES public.orders(id);

ALTER TABLE ONLY public.media_assets
    ADD CONSTRAINT media_assets_uploaded_by_fkey FOREIGN KEY (uploaded_by) REFERENCES public.users(id);

ALTER TABLE ONLY public.brands
    ADD CONSTRAINT brands_logo_asset_id_fkey FOREIGN KEY (logo_asset_id) REFERENCES public.media_assets(id);

ALTER TABLE ONLY public.product_images
    ADD CONSTRAINT product_images_asset_fkey FOREIGN KEY (asset) REFERENCES public.media_assets(id);

ALTER TABLE ONLY public.product_images
    ADD CONSTRAINT product_images_product_fkey FOREIGN KEY (product) REFERENCES public.products(id);

ALTER TABLE ONLY public.product_images
    ADD CONSTRAINT product_images_variant_id_fkey FOREIGN KEY (variant_id) REFERENCES public.product_variants(id);

ALTER TABLE ONLY public.product_variants
    ADD CONSTRAINT product_variants_product_fkey FOREIGN KEY (product) REFERENCES public.products(id);

ALTER TABLE ONLY public.product_variants
    ADD CONSTRAINT product_variants_image_asset_id_fkey FOREIGN KEY (image_asset_id) REFERENCES public.media_assets(id);

ALTER TABLE ONLY public.order_items
    ADD CONSTRAINT order_items_image_asset_id_fkey FOREIGN KEY (image_asset_id) REFERENCES public.media_assets(id);

CREATE INDEX media_assets_status_idx ON public.media_assets USING btree (status, updated_at);
CREATE INDEX media_assets_purpose_target_idx ON public.media_assets USING btree (purpose, target_id);
CREATE UNIQUE INDEX product_images_one_primary_per_product_idx ON public.product_images USING btree (product) WHERE (is_primary = true);
CREATE INDEX product_images_variant_idx ON public.product_images USING btree (variant_id) WHERE (variant_id IS NOT NULL);
CREATE INDEX product_images_product_order_idx ON public.product_images USING btree (product, is_primary DESC, priority);

ALTER TABLE ONLY public.products
    ADD CONSTRAINT products_brand_fkey FOREIGN KEY (brand) REFERENCES public.brands(id);

ALTER TABLE ONLY public.products
    ADD CONSTRAINT products_category_fkey FOREIGN KEY (category) REFERENCES public.categories(id);

ALTER TABLE ONLY public.social_identities
    ADD CONSTRAINT social_identities_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id);

ALTER TABLE ONLY public.stock_movements
    ADD CONSTRAINT stock_movements_order_id_fkey FOREIGN KEY (order_id) REFERENCES public.orders(id);

ALTER TABLE ONLY public.stock_movements
    ADD CONSTRAINT stock_movements_sku_fkey FOREIGN KEY (sku) REFERENCES public.product_variants(id);

ALTER TABLE ONLY public.user_addresses
    ADD CONSTRAINT user_addresses_owner_fkey FOREIGN KEY (owner) REFERENCES public.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_avatar_fkey FOREIGN KEY (avatar) REFERENCES public.media_assets(id);

ALTER TABLE ONLY public.categories
    ADD CONSTRAINT categories_parent_id_fkey FOREIGN KEY (parent_id) REFERENCES public.categories(id) ON DELETE RESTRICT;

ALTER TABLE ONLY public.products
    ADD CONSTRAINT products_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.users(id) ON DELETE RESTRICT;

ALTER TABLE ONLY public.products
    ADD CONSTRAINT products_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES public.users(id) ON DELETE RESTRICT;

ALTER TABLE ONLY public.orders
    ADD CONSTRAINT orders_assigned_staff_id_fkey FOREIGN KEY (assigned_staff_id) REFERENCES public.users(id) ON DELETE RESTRICT;

ALTER TABLE ONLY public.email_outbox
    ADD CONSTRAINT email_outbox_voucher_id_fkey FOREIGN KEY (voucher_id) REFERENCES public.user_vouchers(id) ON DELETE RESTRICT;

ALTER TABLE ONLY public.voucher_programs
    ADD CONSTRAINT voucher_programs_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.users(id) ON DELETE RESTRICT;

ALTER TABLE ONLY public.voucher_releases
    ADD CONSTRAINT voucher_releases_program_id_fkey FOREIGN KEY (program_id) REFERENCES public.voucher_programs(id) ON DELETE RESTRICT;

ALTER TABLE ONLY public.voucher_releases
    ADD CONSTRAINT voucher_releases_assigned_staff_id_fkey FOREIGN KEY (assigned_staff_id) REFERENCES public.users(id) ON DELETE RESTRICT;

ALTER TABLE ONLY public.voucher_releases
    ADD CONSTRAINT voucher_releases_published_by_fkey FOREIGN KEY (published_by) REFERENCES public.users(id) ON DELETE RESTRICT;

ALTER TABLE ONLY public.voucher_recipients
    ADD CONSTRAINT voucher_recipients_release_id_fkey FOREIGN KEY (release_id) REFERENCES public.voucher_releases(id) ON DELETE RESTRICT;

ALTER TABLE ONLY public.voucher_recipients
    ADD CONSTRAINT voucher_recipients_customer_id_fkey FOREIGN KEY (customer_id) REFERENCES public.users(id) ON DELETE RESTRICT;

ALTER TABLE ONLY public.voucher_recipients
    ADD CONSTRAINT voucher_recipients_selected_by_fkey FOREIGN KEY (selected_by) REFERENCES public.users(id) ON DELETE RESTRICT;

ALTER TABLE ONLY public.user_vouchers
    ADD CONSTRAINT user_vouchers_release_id_fkey FOREIGN KEY (release_id) REFERENCES public.voucher_releases(id) ON DELETE RESTRICT;

ALTER TABLE ONLY public.user_vouchers
    ADD CONSTRAINT user_vouchers_customer_id_fkey FOREIGN KEY (customer_id) REFERENCES public.users(id) ON DELETE RESTRICT;

ALTER TABLE ONLY public.voucher_redemptions
    ADD CONSTRAINT voucher_redemptions_voucher_id_fkey FOREIGN KEY (voucher_id) REFERENCES public.user_vouchers(id) ON DELETE RESTRICT;

ALTER TABLE ONLY public.voucher_redemptions
    ADD CONSTRAINT voucher_redemptions_order_id_fkey FOREIGN KEY (order_id) REFERENCES public.orders(id) ON DELETE RESTRICT;

-- View tra cứu đơn hàng và biến thể sản phẩm

CREATE VIEW public.order_details AS
 SELECT id,
    owner,
    code,
    created,
    expires,
    state,
    recipient,
    address,
    phone,
    total,
    request_id,
    payment_method,
    stripe_mode,
    ( SELECT jsonb_agg((to_jsonb(i.*) - 'order_id'::text) ORDER BY i.sku) AS jsonb_agg
           FROM public.order_items i
          WHERE (i.order_id = o.id)) AS lines
   FROM public.orders o;

CREATE VIEW public.variants AS
 SELECT v.id,
    v.product,
    v.color,
    v.size,
    v.image,
    v.price,
    v.original,
    i.stock
   FROM (public.product_variants v
     JOIN public.inventories i USING (id));

-- Đánh dấu phiên bản sau khi tất cả đối tượng đã được tạo thành công.
INSERT INTO public.alembic_version (version_num) VALUES ('0008');

COMMIT;
