-- VeloAxis · PostgreSQL · ERD v9 (Alembic 0014_inventory_stocktakes)
-- 46 bảng nghiệp vụ · 91 khóa ngoại · 504 cột · 8 chỉ mục duy nhất có điều kiện
-- Tách biệt hoàn toàn tài khoản Khách hàng (A01–A05) và Tài khoản nội bộ Staff/Admin (G01–G05).
-- Dùng một lần cho database UTF-8 trống có sẵn schema public.

BEGIN;
SET LOCAL search_path = pg_catalog, public;
SET LOCAL standard_conforming_strings = on;

-- ============================================================================
-- 0. Sequences sinh mã định danh nghiệp vụ (tránh MAX + 1)
-- ============================================================================
CREATE SEQUENCE public.seq_customer_code_kh START WITH 1 INCREMENT BY 1;
CREATE SEQUENCE public.seq_employee_code_nv START WITH 1 INCREMENT BY 1;
CREATE SEQUENCE public.seq_employee_code_qt START WITH 1 INCREMENT BY 1;
CREATE SEQUENCE public.seq_category_code START WITH 1 INCREMENT BY 1;
CREATE SEQUENCE public.seq_brand_code START WITH 1 INCREMENT BY 1;
CREATE SEQUENCE public.seq_product_code START WITH 1 INCREMENT BY 1;
CREATE SEQUENCE public.seq_transaction_code START WITH 1 INCREMENT BY 1;
CREATE SEQUENCE public.seq_program_code START WITH 1 INCREMENT BY 1;
CREATE SEQUENCE public.seq_release_code START WITH 1 INCREMENT BY 1;
CREATE SEQUENCE public.seq_issue_code START WITH 1 INCREMENT BY 1;

-- ============================================================================
-- G. Tài khoản nội bộ (5 bảng: G01–G05) — tạo trước để B/C/E/F tham chiếu
-- ============================================================================

-- G01 · vai_tro_noi_bo
CREATE TABLE public.internal_roles (
    role_code varchar(20) NOT NULL,
    name varchar(80) NOT NULL,
    description text,
    CONSTRAINT internal_roles_pkey PRIMARY KEY (role_code),
    CONSTRAINT internal_roles_name_key UNIQUE (name),
    CONSTRAINT internal_roles_code_check CHECK (role_code IN ('STAFF', 'ADMIN'))
);

-- G02 · tai_khoan_noi_bo (FK avatar_asset_id thêm sau F01)
CREATE TABLE public.internal_accounts (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    employee_code varchar(20) NOT NULL,
    role_code varchar(20) NOT NULL,
    created_by uuid,
    username varchar(50) NOT NULL,
    email varchar(254) NOT NULL,
    password_hash text,
    full_name varchar(150) NOT NULL,
    phone varchar(20),
    avatar_asset_id uuid,
    status varchar(20) DEFAULT 'INVITED' NOT NULL,
    email_verified_at timestamptz,
    last_login_at timestamptz,
    version integer DEFAULT 1 NOT NULL,
    created_at timestamptz DEFAULT now() NOT NULL,
    updated_at timestamptz DEFAULT now() NOT NULL,
    CONSTRAINT internal_accounts_lookup_code_check CHECK (employee_code !~ '^[[:space:]]|[[:space:]]$' AND employee_code <> ''),
    CONSTRAINT internal_accounts_pkey PRIMARY KEY (id),
    CONSTRAINT internal_accounts_username_key UNIQUE (username),
    CONSTRAINT internal_accounts_email_key UNIQUE (email),
    CONSTRAINT internal_accounts_employee_code_key UNIQUE (employee_code),
    CONSTRAINT internal_accounts_status_check CHECK (status IN ('INVITED', 'ACTIVE', 'SUSPENDED', 'REVOKED')),
    CONSTRAINT internal_accounts_staff_has_creator_check CHECK (role_code <> 'STAFF' OR created_by IS NOT NULL),
    CONSTRAINT internal_accounts_no_self_creator_check CHECK (created_by IS NULL OR created_by <> id),
    CONSTRAINT internal_accounts_active_credentials_check CHECK (
        status <> 'ACTIVE' OR (password_hash IS NOT NULL AND email_verified_at IS NOT NULL)
    ),
    CONSTRAINT internal_accounts_version_check CHECK (version >= 1),
    CONSTRAINT internal_accounts_role_code_fkey FOREIGN KEY (role_code) REFERENCES public.internal_roles(role_code) ON DELETE RESTRICT,
    CONSTRAINT internal_accounts_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.internal_accounts(id) ON DELETE RESTRICT
);

-- G03 · loi_moi_nhan_vien
CREATE TABLE public.staff_invitations (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    staff_account_id uuid NOT NULL,
    invited_by uuid NOT NULL,
    recipient_email varchar(254) NOT NULL,
    token_hash varchar(128) NOT NULL,
    expires_at timestamptz NOT NULL,
    activated_at timestamptz,
    revoked_at timestamptz,
    created_at timestamptz DEFAULT now() NOT NULL,
    CONSTRAINT staff_invitations_pkey PRIMARY KEY (id),
    CONSTRAINT staff_invitations_token_hash_key UNIQUE (token_hash),
    CONSTRAINT staff_invitations_distinct_actor_check CHECK (staff_account_id <> invited_by),
    CONSTRAINT staff_invitations_terminal_check CHECK (NOT (activated_at IS NOT NULL AND revoked_at IS NOT NULL)),
    CONSTRAINT staff_invitations_staff_account_id_fkey FOREIGN KEY (staff_account_id) REFERENCES public.internal_accounts(id) ON DELETE RESTRICT,
    CONSTRAINT staff_invitations_invited_by_fkey FOREIGN KEY (invited_by) REFERENCES public.internal_accounts(id) ON DELETE RESTRICT
);

-- G04 · phien_noi_bo
CREATE TABLE public.internal_sessions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    internal_account_id uuid NOT NULL,
    token_hash varchar(128) NOT NULL,
    csrf_token_hash varchar(128) NOT NULL,
    expires_at timestamptz NOT NULL,
    revoked_at timestamptz,
    last_used_at timestamptz DEFAULT now() NOT NULL,
    created_at timestamptz DEFAULT now() NOT NULL,
    CONSTRAINT internal_sessions_pkey PRIMARY KEY (id),
    CONSTRAINT internal_sessions_token_hash_key UNIQUE (token_hash),
    CONSTRAINT internal_sessions_expires_check CHECK (expires_at > created_at),
    CONSTRAINT internal_sessions_internal_account_id_fkey FOREIGN KEY (internal_account_id) REFERENCES public.internal_accounts(id) ON DELETE RESTRICT
);

-- G05 · xac_thuc_noi_bo (chỉ dùng cho nội bộ sau kích hoạt, không thay thế G03)
CREATE TABLE public.internal_challenges (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    internal_account_id uuid NOT NULL,
    kind varchar(32) NOT NULL,
    target_email varchar(254),
    token_hash varchar(128) NOT NULL,
    context jsonb,
    failed_attempts integer DEFAULT 0 NOT NULL,
    expires_at timestamptz NOT NULL,
    consumed_at timestamptz,
    revoked_at timestamptz,
    created_at timestamptz DEFAULT now() NOT NULL,
    CONSTRAINT internal_challenges_pkey PRIMARY KEY (id),
    CONSTRAINT internal_challenges_token_hash_key UNIQUE (token_hash),
    CONSTRAINT internal_challenges_kind_check CHECK (kind IN ('PASSWORD_RESET', 'PASSWORD_CHANGE', 'EMAIL_VERIFY')),
    CONSTRAINT internal_challenges_failed_attempts_check CHECK (failed_attempts >= 0),
    CONSTRAINT internal_challenges_terminal_check CHECK (NOT (consumed_at IS NOT NULL AND revoked_at IS NOT NULL)),
    CONSTRAINT internal_challenges_internal_account_id_fkey FOREIGN KEY (internal_account_id) REFERENCES public.internal_accounts(id) ON DELETE RESTRICT
);

-- ============================================================================
-- A. Khách hàng (5 bảng: A01–A05)
-- ============================================================================

-- A01 · khach_hang (FK avatar_asset_id thêm sau F01)
CREATE TABLE public.customers (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    customer_code varchar(20) NOT NULL,
    username varchar(50),
    email varchar(254),
    password_hash text,
    full_name varchar(150),
    phone varchar(20),
    avatar_asset_id uuid,
    status varchar(20) DEFAULT 'ACTIVE' NOT NULL,
    email_verified_at timestamptz,
    last_login_at timestamptz,
    version integer DEFAULT 1 NOT NULL,
    created_at timestamptz DEFAULT now() NOT NULL,
    updated_at timestamptz DEFAULT now() NOT NULL,
    CONSTRAINT customers_lookup_code_check CHECK (customer_code !~ '^[[:space:]]|[[:space:]]$' AND customer_code <> ''),
    CONSTRAINT customers_pkey PRIMARY KEY (id),
    CONSTRAINT customers_username_key UNIQUE (username),
    CONSTRAINT customers_email_key UNIQUE (email),
    CONSTRAINT customers_customer_code_key UNIQUE (customer_code),
    CONSTRAINT customers_status_check CHECK (status IN ('ACTIVE', 'SUSPENDED', 'REVOKED')),
    CONSTRAINT customers_version_check CHECK (version >= 1),
    CONSTRAINT customers_verified_has_email_check CHECK (email_verified_at IS NULL OR email IS NOT NULL)
);

-- A02 · tai_khoan_lien_ket (chỉ dành cho khách hàng)
CREATE TABLE public.social_identities (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    customer_id uuid NOT NULL,
    provider varchar(20) NOT NULL,
    provider_user_id varchar(255) NOT NULL,
    provider_email varchar(254),
    provider_email_verified boolean,
    created_at timestamptz DEFAULT now() NOT NULL,
    last_used_at timestamptz,
    CONSTRAINT social_identities_pkey PRIMARY KEY (id),
    CONSTRAINT social_identities_provider_user_key UNIQUE (provider, provider_user_id),
    CONSTRAINT social_identities_customer_provider_key UNIQUE (customer_id, provider),
    CONSTRAINT social_identities_provider_check CHECK (provider IN ('GOOGLE', 'FACEBOOK')),
    CONSTRAINT social_identities_customer_id_fkey FOREIGN KEY (customer_id) REFERENCES public.customers(id) ON DELETE RESTRICT
);

-- A03 · phien_khach_hang
CREATE TABLE public.customer_sessions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    customer_id uuid NOT NULL,
    token_hash varchar(128) NOT NULL,
    csrf_token_hash varchar(128) NOT NULL,
    expires_at timestamptz NOT NULL,
    revoked_at timestamptz,
    last_used_at timestamptz DEFAULT now() NOT NULL,
    created_at timestamptz DEFAULT now() NOT NULL,
    CONSTRAINT customer_sessions_pkey PRIMARY KEY (id),
    CONSTRAINT customer_sessions_token_hash_key UNIQUE (token_hash),
    CONSTRAINT customer_sessions_expires_check CHECK (expires_at > created_at),
    CONSTRAINT customer_sessions_customer_id_fkey FOREIGN KEY (customer_id) REFERENCES public.customers(id) ON DELETE RESTRICT
);

-- A04 · xac_thuc_khach_hang
CREATE TABLE public.customer_challenges (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    customer_id uuid,
    kind varchar(32) NOT NULL,
    target_email varchar(254),
    token_hash varchar(128) NOT NULL,
    context jsonb,
    failed_attempts integer DEFAULT 0 NOT NULL,
    expires_at timestamptz NOT NULL,
    consumed_at timestamptz,
    revoked_at timestamptz,
    created_at timestamptz DEFAULT now() NOT NULL,
    CONSTRAINT customer_challenges_pkey PRIMARY KEY (id),
    CONSTRAINT customer_challenges_token_hash_key UNIQUE (token_hash),
    CONSTRAINT customer_challenges_kind_check CHECK (kind IN ('EMAIL_VERIFY', 'OAUTH_STATE', 'PASSWORD_RESET', 'PASSWORD_CHANGE', 'REGISTER_OTP')),
    CONSTRAINT customer_challenges_failed_attempts_check CHECK (failed_attempts >= 0),
    CONSTRAINT customer_challenges_terminal_check CHECK (NOT (consumed_at IS NOT NULL AND revoked_at IS NOT NULL)),
    CONSTRAINT customer_challenges_customer_id_fkey FOREIGN KEY (customer_id) REFERENCES public.customers(id) ON DELETE RESTRICT
);

-- A05 · dia_chi_giao_hang
CREATE TABLE public.customer_addresses (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    customer_id uuid NOT NULL,
    recipient_name varchar(150),
    recipient_phone varchar(20),
    province_code varchar(2) NOT NULL,
    province_name varchar(120) NOT NULL,
    ward_code varchar(5) NOT NULL,
    ward_name varchar(120) NOT NULL,
    address_line varchar(300) NOT NULL,
    is_default boolean DEFAULT false NOT NULL,
    created_at timestamptz DEFAULT now() NOT NULL,
    updated_at timestamptz DEFAULT now() NOT NULL,
    CONSTRAINT customer_addresses_pkey PRIMARY KEY (id),
    CONSTRAINT customer_addresses_province_code_check CHECK (province_code ~ '^[0-9]{2}$'),
    CONSTRAINT customer_addresses_ward_code_check CHECK (ward_code ~ '^[0-9]{5}$'),
    CONSTRAINT customer_addresses_address_line_check CHECK (btrim(address_line) <> ''),
    CONSTRAINT customer_addresses_customer_id_fkey FOREIGN KEY (customer_id) REFERENCES public.customers(id) ON DELETE CASCADE
);

-- ============================================================================
-- F01 · tep_hinh_anh (đúng 1 người tải lên: customer_id XOR internal_account_id)
-- ============================================================================
CREATE TABLE public.media_assets (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    bucket text NOT NULL,
    object_key text NOT NULL,
    generation varchar(32),
    original_filename varchar(255),
    content_type varchar(100),
    size_bytes bigint,
    width integer,
    height integer,
    checksum varchar(128),
    purpose varchar(20) NOT NULL,
    target_id text,
    visibility varchar(20) DEFAULT 'PUBLIC_CATALOG' NOT NULL,
    status varchar(20) DEFAULT 'READY' NOT NULL,
    customer_id uuid,
    internal_account_id uuid,
    created_at timestamptz DEFAULT now() NOT NULL,
    updated_at timestamptz DEFAULT now() NOT NULL,
    deleted_at timestamptz,
    CONSTRAINT media_assets_pkey PRIMARY KEY (id),
    CONSTRAINT media_assets_bucket_object_key_key UNIQUE (bucket, object_key),
    CONSTRAINT media_assets_uploader_xor_check CHECK (num_nonnulls(customer_id, internal_account_id) = 1),
    CONSTRAINT media_assets_size_bytes_check CHECK (size_bytes IS NULL OR size_bytes > 0),
    CONSTRAINT media_assets_width_check CHECK (width IS NULL OR width > 0),
    CONSTRAINT media_assets_height_check CHECK (height IS NULL OR height > 0),
    CONSTRAINT media_assets_purpose_check CHECK (purpose IN ('AVATAR', 'CATEGORY', 'PRODUCT', 'BRAND')),
    CONSTRAINT media_assets_visibility_check CHECK (visibility IN ('PRIVATE', 'PUBLIC_CATALOG')),
    CONSTRAINT media_assets_status_check CHECK (status IN ('PENDING', 'READY', 'FAILED', 'DELETE_PENDING', 'DELETED')),
    CONSTRAINT media_assets_customer_id_fkey FOREIGN KEY (customer_id) REFERENCES public.customers(id) ON DELETE RESTRICT,
    CONSTRAINT media_assets_internal_account_id_fkey FOREIGN KEY (internal_account_id) REFERENCES public.internal_accounts(id) ON DELETE RESTRICT
);

ALTER TABLE public.customers
    ADD CONSTRAINT customers_avatar_asset_id_fkey
    FOREIGN KEY (avatar_asset_id) REFERENCES public.media_assets(id) ON DELETE RESTRICT;

ALTER TABLE public.internal_accounts
    ADD CONSTRAINT internal_accounts_avatar_asset_id_fkey
    FOREIGN KEY (avatar_asset_id) REFERENCES public.media_assets(id) ON DELETE RESTRICT;

-- ============================================================================
-- B. Sản phẩm & biến thể (6 bảng: B01–B06)
-- ============================================================================

-- B01 · danh_muc
CREATE TABLE public.categories (
    id text NOT NULL,
    category_code varchar(20) NOT NULL,
    parent_id text,
    cover_asset_id uuid,
    kind varchar(20) NOT NULL,
    name varchar(150) NOT NULL,
    slug varchar(180) NOT NULL,
    description text,
    sort_order integer DEFAULT 0 NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    version integer DEFAULT 1 NOT NULL,
    created_at timestamptz DEFAULT now() NOT NULL,
    updated_at timestamptz DEFAULT now() NOT NULL,
    CONSTRAINT categories_lookup_code_check CHECK (category_code !~ '^[[:space:]]|[[:space:]]$' AND category_code <> ''),
    CONSTRAINT categories_pkey PRIMARY KEY (id),
    CONSTRAINT categories_slug_key UNIQUE (slug),
    CONSTRAINT categories_category_code_key UNIQUE (category_code),
    CONSTRAINT categories_kind_check CHECK (kind IN ('BIKE', 'ACCESSORY')),
    CONSTRAINT categories_version_check CHECK (version >= 1),
    CONSTRAINT categories_no_self_parent_check CHECK (parent_id IS NULL OR parent_id <> id),
    CONSTRAINT categories_parent_id_fkey FOREIGN KEY (parent_id) REFERENCES public.categories(id) ON DELETE RESTRICT,
    CONSTRAINT categories_cover_asset_id_fkey FOREIGN KEY (cover_asset_id) REFERENCES public.media_assets(id) ON DELETE RESTRICT
);

-- B02 · thuong_hieu
CREATE TABLE public.brands (
    id text NOT NULL,
    brand_code varchar(20) NOT NULL,
    logo_asset_id uuid,
    name varchar(150) NOT NULL,
    slug varchar(180) NOT NULL,
    description text,
    country varchar(100),
    is_active boolean DEFAULT true NOT NULL,
    version integer DEFAULT 1 NOT NULL,
    created_at timestamptz DEFAULT now() NOT NULL,
    updated_at timestamptz DEFAULT now() NOT NULL,
    CONSTRAINT brands_lookup_code_check CHECK (brand_code !~ '^[[:space:]]|[[:space:]]$' AND brand_code <> ''),
    CONSTRAINT brands_pkey PRIMARY KEY (id),
    CONSTRAINT brands_slug_key UNIQUE (slug),
    CONSTRAINT brands_name_key UNIQUE (name),
    CONSTRAINT brands_brand_code_key UNIQUE (brand_code),
    CONSTRAINT brands_version_check CHECK (version >= 1),
    CONSTRAINT brands_logo_asset_id_fkey FOREIGN KEY (logo_asset_id) REFERENCES public.media_assets(id) ON DELETE RESTRICT
);

-- B03 · san_pham
CREATE TABLE public.products (
    id text NOT NULL,
    product_code varchar(24) NOT NULL,
    category_id text,
    brand_id text,
    kind varchar(20) NOT NULL,
    name varchar(200) NOT NULL,
    slug varchar(220) NOT NULL,
    model_name varchar(120),
    model_year smallint,
    short_description varchar(500),
    description text,
    specifications jsonb DEFAULT '{}'::jsonb NOT NULL,
    source_info jsonb,
    warranty_months integer,
    status varchar(20) DEFAULT 'DRAFT' NOT NULL,
    version integer DEFAULT 1 NOT NULL,
    created_by uuid NOT NULL,
    updated_by uuid NOT NULL,
    created_at timestamptz DEFAULT now() NOT NULL,
    updated_at timestamptz DEFAULT now() NOT NULL,
    CONSTRAINT products_lookup_code_check CHECK (product_code !~ '^[[:space:]]|[[:space:]]$' AND product_code <> ''),
    CONSTRAINT products_pkey PRIMARY KEY (id),
    CONSTRAINT products_slug_key UNIQUE (slug),
    CONSTRAINT products_product_code_key UNIQUE (product_code),
    CONSTRAINT products_kind_check CHECK (kind IN ('BIKE', 'ACCESSORY')),
    CONSTRAINT products_status_check CHECK (status IN ('DRAFT', 'ACTIVE', 'HIDDEN', 'DISCONTINUED')),
    CONSTRAINT products_warranty_months_check CHECK (warranty_months IS NULL OR warranty_months >= 0),
    CONSTRAINT products_active_has_category_check CHECK (status <> 'ACTIVE' OR category_id IS NOT NULL),
    CONSTRAINT products_version_check CHECK (version >= 1),
    CONSTRAINT products_category_id_fkey FOREIGN KEY (category_id) REFERENCES public.categories(id) ON DELETE RESTRICT,
    CONSTRAINT products_brand_id_fkey FOREIGN KEY (brand_id) REFERENCES public.brands(id) ON DELETE RESTRICT,
    CONSTRAINT products_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.internal_accounts(id) ON DELETE RESTRICT,
    CONSTRAINT products_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES public.internal_accounts(id) ON DELETE RESTRICT
);

-- B04 · bien_the_san_pham (duy nhất list_price)
CREATE TABLE public.product_variants (
    id text NOT NULL,
    product_id text NOT NULL,
    sku varchar(80) NOT NULL,
    barcode varchar(32),
    color varchar(80),
    size varchar(80),
    option_values jsonb DEFAULT '{}'::jsonb NOT NULL,
    option_key varchar(255) NOT NULL,
    specifications jsonb DEFAULT '{}'::jsonb NOT NULL,
    list_price bigint NOT NULL,
    status varchar(20) DEFAULT 'ACTIVE' NOT NULL,
    version integer DEFAULT 1 NOT NULL,
    created_at timestamptz DEFAULT now() NOT NULL,
    updated_at timestamptz DEFAULT now() NOT NULL,
    CONSTRAINT product_variants_lookup_code_check CHECK (sku !~ '^[[:space:]]|[[:space:]]$' AND sku <> ''),
    CONSTRAINT product_variants_pkey PRIMARY KEY (id),
    CONSTRAINT product_variants_sku_key UNIQUE (sku),
    CONSTRAINT product_variants_product_option_key_key UNIQUE (product_id, option_key),
    CONSTRAINT product_variants_product_id_id_key UNIQUE (product_id, id),
    CONSTRAINT product_variants_barcode_key UNIQUE (barcode),
    CONSTRAINT product_variants_list_price_check CHECK (list_price > 0),
    CONSTRAINT product_variants_status_check CHECK (status IN ('ACTIVE', 'HIDDEN', 'DISCONTINUED')),
    CONSTRAINT product_variants_version_check CHECK (version >= 1),
    CONSTRAINT product_variants_product_id_fkey FOREIGN KEY (product_id) REFERENCES public.products(id) ON DELETE RESTRICT
);

-- B05 · hinh_anh_san_pham
CREATE TABLE public.product_images (
    product_id text NOT NULL,
    variant_id text,
    asset_id uuid NOT NULL,
    sort_order integer DEFAULT 0 NOT NULL,
    alt_text varchar(255),
    is_primary boolean DEFAULT false NOT NULL,
    created_at timestamptz DEFAULT now() NOT NULL,
    CONSTRAINT product_images_pkey PRIMARY KEY (product_id, asset_id),
    CONSTRAINT product_images_product_sort_order_key UNIQUE (product_id, sort_order),
    CONSTRAINT product_images_product_id_fkey FOREIGN KEY (product_id) REFERENCES public.products(id) ON DELETE RESTRICT,
    CONSTRAINT product_images_product_variant_fkey FOREIGN KEY (product_id, variant_id) REFERENCES public.product_variants(product_id, id) ON DELETE RESTRICT,
    CONSTRAINT product_images_asset_id_fkey FOREIGN KEY (asset_id) REFERENCES public.media_assets(id) ON DELETE RESTRICT
);

-- B06 · san_pham_yeu_thich (chỉ thuộc khách hàng A01)
CREATE TABLE public.favorites (
    customer_id uuid NOT NULL,
    variant_id text NOT NULL,
    created_at timestamptz DEFAULT now() NOT NULL,
    CONSTRAINT favorites_pkey PRIMARY KEY (customer_id, variant_id),
    CONSTRAINT favorites_customer_id_fkey FOREIGN KEY (customer_id) REFERENCES public.customers(id) ON DELETE CASCADE,
    CONSTRAINT favorites_variant_id_fkey FOREIGN KEY (variant_id) REFERENCES public.product_variants(id) ON DELETE CASCADE
);

-- ============================================================================
-- C. Đơn hàng & tồn kho (7 bảng: C01–C07)
-- ============================================================================

-- C01 · ton_kho
CREATE TABLE public.inventories (
    variant_id text NOT NULL,
    on_hand integer DEFAULT 0 NOT NULL,
    reserved integer DEFAULT 0 NOT NULL,
    version integer DEFAULT 1 NOT NULL,
    updated_at timestamptz DEFAULT now() NOT NULL,
    CONSTRAINT inventories_pkey PRIMARY KEY (variant_id),
    CONSTRAINT inventories_stock_check CHECK (on_hand >= 0 AND reserved >= 0 AND reserved <= on_hand),
    CONSTRAINT inventories_version_check CHECK (version >= 1),
    CONSTRAINT inventories_variant_id_fkey FOREIGN KEY (variant_id) REFERENCES public.product_variants(id) ON DELETE RESTRICT
);

-- C02 · don_hang (FK F3 settled_payment_id thêm sau D01)
CREATE TABLE public.orders (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    order_number bigint GENERATED ALWAYS AS IDENTITY (START WITH 20261 INCREMENT BY 1) NOT NULL,
    customer_id uuid NOT NULL,
    assigned_staff_id uuid,
    status varchar(24) DEFAULT 'PENDING_PAYMENT' NOT NULL,
    customer_name varchar(150) NOT NULL,
    customer_phone varchar(20) NOT NULL,
    customer_email varchar(254) NOT NULL,
    shipping_address jsonb NOT NULL,
    payment_method varchar(20) DEFAULT 'STRIPE' NOT NULL,
    subtotal_amount bigint NOT NULL,
    discount_amount bigint DEFAULT 0 NOT NULL,
    shipping_fee bigint DEFAULT 0 NOT NULL,
    total_amount bigint NOT NULL,
    currency char(3) DEFAULT 'VND' NOT NULL,
    voucher_snapshot jsonb,
    idempotency_key varchar(128) NOT NULL,
    request_hash varchar(128) NOT NULL,
    payment_deadline timestamptz NOT NULL,
    settled_payment_id uuid,
    paid_at timestamptz,
    version integer DEFAULT 1 NOT NULL,
    created_at timestamptz DEFAULT now() NOT NULL,
    updated_at timestamptz DEFAULT now() NOT NULL,
    CONSTRAINT orders_pkey PRIMARY KEY (id),
    CONSTRAINT orders_order_number_key UNIQUE (order_number),
    CONSTRAINT orders_customer_idempotency_key UNIQUE (customer_id, idempotency_key),
    CONSTRAINT orders_settled_payment_id_key UNIQUE (settled_payment_id),
    CONSTRAINT orders_id_customer_id_key UNIQUE (id, customer_id),
    CONSTRAINT orders_status_check CHECK (status IN ('PENDING_PAYMENT', 'CONFIRMED', 'PREPARING', 'SHIPPING', 'COMPLETED', 'CANCELLED', 'EXPIRED', 'RETURNED')),
    CONSTRAINT orders_payment_method_check CHECK (payment_method IN ('STRIPE', 'COD')),
    CONSTRAINT orders_amounts_check CHECK (
        subtotal_amount > 0
        AND discount_amount >= 0
        AND discount_amount <= subtotal_amount
        AND shipping_fee >= 0
        AND total_amount > 0
        AND total_amount = subtotal_amount - discount_amount + shipping_fee
    ),
    CONSTRAINT orders_currency_check CHECK (currency = 'VND'),
    CONSTRAINT orders_version_check CHECK (version >= 1),
    CONSTRAINT orders_customer_id_fkey FOREIGN KEY (customer_id) REFERENCES public.customers(id) ON DELETE RESTRICT,
    CONSTRAINT orders_assigned_staff_id_fkey FOREIGN KEY (assigned_staff_id) REFERENCES public.internal_accounts(id) ON DELETE RESTRICT
);

-- C03 · chi_tiet_don_hang (8 cột)
CREATE TABLE public.order_items (
    order_id uuid NOT NULL,
    variant_id text NOT NULL,
    sku varchar(80) NOT NULL,
    product_name varchar(200) NOT NULL,
    variant_snapshot jsonb NOT NULL,
    image_asset_id uuid,
    unit_price bigint NOT NULL,
    quantity integer NOT NULL,
    CONSTRAINT order_items_pkey PRIMARY KEY (order_id, variant_id),
    CONSTRAINT order_items_price_check CHECK (unit_price > 0),
    CONSTRAINT order_items_qty_check CHECK (quantity > 0),
    CONSTRAINT order_items_order_id_fkey FOREIGN KEY (order_id) REFERENCES public.orders(id) ON DELETE RESTRICT,
    CONSTRAINT order_items_variant_id_fkey FOREIGN KEY (variant_id) REFERENCES public.product_variants(id) ON DELETE RESTRICT,
    CONSTRAINT order_items_image_asset_id_fkey FOREIGN KEY (image_asset_id) REFERENCES public.media_assets(id) ON DELETE RESTRICT
);

-- C04 · giu_ton_kho (1 — 0..1 với C03)
CREATE TABLE public.inventory_reservations (
    order_id uuid NOT NULL,
    variant_id text NOT NULL,
    status varchar(20) DEFAULT 'RESERVED' NOT NULL,
    expires_at timestamptz NOT NULL,
    reserved_at timestamptz DEFAULT now() NOT NULL,
    released_at timestamptz,
    consumed_at timestamptz,
    CONSTRAINT inventory_reservations_pkey PRIMARY KEY (order_id, variant_id),
    CONSTRAINT inventory_reservations_status_check CHECK (status IN ('RESERVED', 'CONSUMED', 'RELEASED')),
    CONSTRAINT inventory_reservations_terminal_check CHECK (NOT (released_at IS NOT NULL AND consumed_at IS NOT NULL)),
    CONSTRAINT inventory_reservations_order_item_fkey FOREIGN KEY (order_id, variant_id) REFERENCES public.order_items(order_id, variant_id) ON DELETE RESTRICT
);

-- C05 · bien_dong_ton_kho
CREATE TABLE public.stock_movements (
    id bigint GENERATED ALWAYS AS IDENTITY (START WITH 1 INCREMENT BY 1) NOT NULL,
    variant_id text NOT NULL,
    order_id uuid,
    internal_account_id uuid,
    kind varchar(20) NOT NULL,
    delta_on_hand integer NOT NULL,
    delta_reserved integer NOT NULL,
    reason varchar(255) NOT NULL,
    request_key varchar(128) NOT NULL,
    created_at timestamptz DEFAULT now() NOT NULL,
    CONSTRAINT stock_movements_pkey PRIMARY KEY (id),
    CONSTRAINT stock_movements_request_key_key UNIQUE (request_key),
    CONSTRAINT stock_movements_delta_check CHECK (CASE kind
        WHEN 'IMPORT' THEN delta_on_hand > 0 AND delta_reserved = 0
        WHEN 'ADJUST' THEN delta_on_hand <> 0 AND delta_reserved = 0
        WHEN 'RESERVE' THEN delta_on_hand = 0 AND delta_reserved > 0
        WHEN 'RELEASE' THEN delta_on_hand = 0 AND delta_reserved < 0
        WHEN 'CONSUME' THEN delta_on_hand < 0 AND delta_reserved = delta_on_hand
        ELSE false END),
    CONSTRAINT stock_movements_kind_check CHECK (kind IN ('IMPORT', 'ADJUST', 'RESERVE', 'RELEASE', 'CONSUME')),
    CONSTRAINT stock_movements_order_for_reservation_check CHECK (
        (kind IN ('RESERVE', 'RELEASE', 'CONSUME') AND order_id IS NOT NULL)
        OR (kind IN ('IMPORT', 'ADJUST') AND order_id IS NULL)
    ),
    CONSTRAINT stock_movements_manual_requires_internal_check CHECK (
        kind NOT IN ('IMPORT', 'ADJUST') OR internal_account_id IS NOT NULL
    ),
    CONSTRAINT stock_movements_variant_id_fkey FOREIGN KEY (variant_id) REFERENCES public.inventories(variant_id) ON DELETE RESTRICT,
    CONSTRAINT stock_movements_reservation_fkey FOREIGN KEY (order_id, variant_id) REFERENCES public.inventory_reservations(order_id, variant_id) ON DELETE RESTRICT,
    CONSTRAINT stock_movements_internal_account_id_fkey FOREIGN KEY (internal_account_id) REFERENCES public.internal_accounts(id) ON DELETE RESTRICT
);

-- C06 · lich_su_trang_thai_don (actor_type + FK ghép F3 bảo đảm khách chỉ thao tác đơn của mình)
CREATE TABLE public.order_status_history (
    id bigint GENERATED ALWAYS AS IDENTITY (START WITH 1 INCREMENT BY 1) NOT NULL,
    order_id uuid NOT NULL,
    actor_type varchar(16) NOT NULL,
    internal_account_id uuid,
    customer_id uuid,
    from_status varchar(24),
    to_status varchar(24) NOT NULL,
    reason varchar(255),
    created_at timestamptz DEFAULT now() NOT NULL,
    internal_note varchar(255),
    event_kind varchar(32),
    event_id uuid UNIQUE,
    details jsonb,
    CONSTRAINT order_status_history_pkey PRIMARY KEY (id),
    CONSTRAINT order_status_history_actor_check CHECK (
        (actor_type = 'CUSTOMER' AND customer_id IS NOT NULL AND internal_account_id IS NULL)
        OR (actor_type = 'INTERNAL' AND internal_account_id IS NOT NULL AND customer_id IS NULL)
        OR (actor_type = 'SYSTEM' AND customer_id IS NULL AND internal_account_id IS NULL)
    ),
    CONSTRAINT order_status_history_order_id_fkey FOREIGN KEY (order_id) REFERENCES public.orders(id) ON DELETE RESTRICT,
    CONSTRAINT order_status_history_internal_account_id_fkey FOREIGN KEY (internal_account_id) REFERENCES public.internal_accounts(id) ON DELETE RESTRICT,
    CONSTRAINT order_status_history_order_customer_fkey FOREIGN KEY (order_id, customer_id) REFERENCES public.orders(id, customer_id) ON DELETE RESTRICT
);

-- C07 · lich_su_phan_cong
CREATE TABLE public.order_assignments (
    id bigint GENERATED ALWAYS AS IDENTITY (START WITH 1 INCREMENT BY 1) NOT NULL,
    order_id uuid NOT NULL,
    from_staff_id uuid,
    to_staff_id uuid,
    assigned_by uuid,
    reason varchar(255),
    created_at timestamptz DEFAULT now() NOT NULL,
    CONSTRAINT order_assignments_pkey PRIMARY KEY (id),
    CONSTRAINT order_assignments_order_id_fkey FOREIGN KEY (order_id) REFERENCES public.orders(id) ON DELETE RESTRICT,
    CONSTRAINT order_assignments_from_staff_id_fkey FOREIGN KEY (from_staff_id) REFERENCES public.internal_accounts(id) ON DELETE RESTRICT,
    CONSTRAINT order_assignments_to_staff_id_fkey FOREIGN KEY (to_staff_id) REFERENCES public.internal_accounts(id) ON DELETE RESTRICT,
    CONSTRAINT order_assignments_assigned_by_fkey FOREIGN KEY (assigned_by) REFERENCES public.internal_accounts(id) ON DELETE RESTRICT
);

-- ============================================================================
-- D. Thanh toán và email (D01–D06, D03 tạo sau E04)
-- ============================================================================

-- D01 · thanh_toan (1 — N từ orders)
CREATE TABLE public.payments (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    transaction_code varchar(24) NOT NULL,
    order_id uuid NOT NULL,
    provider varchar(20) DEFAULT 'STRIPE' NOT NULL,
    environment varchar(20) DEFAULT 'dev' NOT NULL,
    payment_mode varchar(12) DEFAULT 'TEST' NOT NULL,
    idempotency_key varchar(128) NOT NULL,
    session_id varchar(255),
    intent_id varchar(255),
    expected_amount bigint NOT NULL,
    paid_amount bigint,
    currency char(3) DEFAULT 'VND' NOT NULL,
    status varchar(24) DEFAULT 'CREATING' NOT NULL,
    review_required boolean DEFAULT false NOT NULL,
    review_reason text,
    last_error_code varchar(80),
    requested_expires_at timestamptz NOT NULL,
    provider_expires_at timestamptz,
    paid_at timestamptz,
    created_at timestamptz DEFAULT now() NOT NULL,
    updated_at timestamptz DEFAULT now() NOT NULL,
    CONSTRAINT payments_lookup_code_check CHECK (transaction_code !~ '^[[:space:]]|[[:space:]]$' AND transaction_code <> ''),
    CONSTRAINT payments_pkey PRIMARY KEY (id),
    CONSTRAINT payments_order_id_id_key UNIQUE (order_id, id),
    CONSTRAINT payments_provider_env_mode_idem_key UNIQUE (provider, environment, payment_mode, idempotency_key),
    CONSTRAINT payments_provider_env_mode_session_key UNIQUE (provider, environment, payment_mode, session_id),
    CONSTRAINT payments_provider_env_mode_intent_key UNIQUE (provider, environment, payment_mode, intent_id),
    CONSTRAINT payments_transaction_code_key UNIQUE (transaction_code),
    CONSTRAINT payments_provider_check CHECK (provider IN ('STRIPE','COD')),
    CONSTRAINT payments_cod_check CHECK (provider <> 'COD' OR (
        status = 'SUCCEEDED' AND paid_at IS NOT NULL AND paid_amount IS NOT NULL
        AND paid_amount = expected_amount AND session_id IS NULL AND intent_id IS NULL
    )),
    CONSTRAINT payments_mode_check CHECK (payment_mode IN ('TEST', 'LIVE')),
    CONSTRAINT payments_status_check CHECK (status IN ('CREATING', 'PENDING', 'PROCESSING', 'SUCCEEDED', 'FAILED', 'EXPIRED', 'CANCELLED', 'REVIEW_REQUIRED', 'REFUNDED')),
    CONSTRAINT payments_amounts_check CHECK (expected_amount > 0 AND (paid_amount IS NULL OR paid_amount >= 0)),
    CONSTRAINT payments_currency_check CHECK (currency = 'VND'),
    CONSTRAINT payments_order_id_fkey FOREIGN KEY (order_id) REFERENCES public.orders(id) ON DELETE RESTRICT
);

-- D06 · Hoàn tiền toàn phần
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

-- C02 F3 · composite FK bảo đảm khoản thu ghi nhận thuộc đúng đơn hàng
ALTER TABLE public.orders
    ADD CONSTRAINT orders_settled_payment_fkey
    FOREIGN KEY (id, settled_payment_id) REFERENCES public.payments(order_id, id) ON DELETE RESTRICT;

-- D02 · su_kien_thanh_toan (17 cột, payment_id NULL khi webhook tới sớm)
CREATE TABLE public.payment_events (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    payment_id uuid,
    provider varchar(20) DEFAULT 'STRIPE' NOT NULL,
    environment varchar(20) DEFAULT 'dev' NOT NULL,
    payment_mode varchar(12) DEFAULT 'TEST' NOT NULL,
    provider_event_id varchar(255) NOT NULL,
    event_type varchar(120) NOT NULL,
    object_id varchar(255) NOT NULL,
    payload jsonb NOT NULL,
    status varchar(24) DEFAULT 'RECEIVED' NOT NULL,
    attempts integer DEFAULT 0 NOT NULL,
    next_attempt_at timestamptz,
    lease_until timestamptz,
    error_code varchar(80),
    event_created_at timestamptz NOT NULL,
    received_at timestamptz DEFAULT now() NOT NULL,
    processed_at timestamptz,
    CONSTRAINT payment_events_pkey PRIMARY KEY (id),
    CONSTRAINT payment_events_provider_event_key UNIQUE (provider, environment, payment_mode, provider_event_id),
    CONSTRAINT payment_events_status_check CHECK (status IN ('RECEIVED', 'PROCESSING', 'PROCESSED', 'REVIEW_REQUIRED')),
    CONSTRAINT payment_events_attempts_check CHECK (attempts >= 0),
    CONSTRAINT payment_events_payment_id_fkey FOREIGN KEY (payment_id) REFERENCES public.payments(id) ON DELETE RESTRICT
);

-- ============================================================================
-- E. Chương trình voucher (5 bảng: E01–E05)
-- ============================================================================

-- E01 · chuong_trinh_khuyen_mai
CREATE TABLE public.voucher_programs (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    program_code varchar(24) NOT NULL,
    name varchar(160) NOT NULL,
    description text,
    discount_type varchar(20) NOT NULL,
    discount_value bigint NOT NULL,
    max_discount_amount bigint,
    min_spend_amount bigint DEFAULT 0 NOT NULL,
    scope_type varchar(20) DEFAULT 'ALL' NOT NULL,
    scope_ids jsonb DEFAULT '[]'::jsonb NOT NULL,
    version integer DEFAULT 1 NOT NULL,
    archived_at timestamptz,
    created_by uuid NOT NULL,
    created_at timestamptz DEFAULT now() NOT NULL,
    updated_at timestamptz DEFAULT now() NOT NULL,
    CONSTRAINT voucher_programs_lookup_code_check CHECK (program_code !~ '^[[:space:]]|[[:space:]]$' AND program_code <> ''),
    CONSTRAINT voucher_programs_pkey PRIMARY KEY (id),
    CONSTRAINT voucher_programs_program_code_key UNIQUE (program_code),
    CONSTRAINT voucher_programs_discount_type_check CHECK (discount_type IN ('FIXED', 'PERCENT')),
    CONSTRAINT voucher_programs_discount_value_check CHECK (discount_value > 0),
    CONSTRAINT voucher_programs_discount_rule_check CHECK (
        (discount_type = 'FIXED' AND max_discount_amount IS NULL)
        OR (discount_type = 'PERCENT' AND discount_value <= 100 AND max_discount_amount IS NOT NULL AND max_discount_amount > 0)
    ),
    CONSTRAINT voucher_programs_min_spend_check CHECK (min_spend_amount >= 0),
    CONSTRAINT voucher_programs_scope_type_check CHECK (scope_type IN ('ALL', 'CATEGORY', 'PRODUCT', 'VARIANT')),
    CONSTRAINT voucher_programs_version_check CHECK (version >= 1),
    CONSTRAINT voucher_programs_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.internal_accounts(id) ON DELETE RESTRICT
);

-- E02 · dot_phat_hanh_voucher
CREATE TABLE public.voucher_releases (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    program_id uuid NOT NULL,
    code varchar(64) NOT NULL,
    promo_code varchar(64),
    title varchar(160) NOT NULL,
    rule_snapshot jsonb NOT NULL,
    scope_snapshot jsonb NOT NULL,
    channel varchar(20) NOT NULL,
    starts_at timestamptz NOT NULL,
    ends_at timestamptz NOT NULL,
    quota integer NOT NULL,
    issued_count integer DEFAULT 0 NOT NULL,
    audience_filter jsonb,
    status varchar(20) DEFAULT 'DRAFT' NOT NULL,
    assigned_staff_id uuid,
    published_by uuid,
    published_at timestamptz,
    paused_reason text,
    ended_reason text,
    version integer DEFAULT 1 NOT NULL,
    created_at timestamptz DEFAULT now() NOT NULL,
    updated_at timestamptz DEFAULT now() NOT NULL,
    CONSTRAINT voucher_releases_lookup_code_check CHECK (code !~ '^[[:space:]]|[[:space:]]$' AND code <> ''),
    CONSTRAINT voucher_releases_pkey PRIMARY KEY (id),
    CONSTRAINT voucher_releases_code_key UNIQUE (code),
    CONSTRAINT voucher_releases_promo_code_key UNIQUE (promo_code),
    CONSTRAINT voucher_releases_channel_check CHECK (channel IN ('PUBLIC', 'TARGETED')),
    CONSTRAINT voucher_releases_targeted_no_promo_check CHECK (channel <> 'TARGETED' OR promo_code IS NULL),
    CONSTRAINT voucher_releases_window_check CHECK (starts_at < ends_at),
    CONSTRAINT voucher_releases_quota_check CHECK (quota > 0 AND issued_count >= 0 AND issued_count <= quota),
    CONSTRAINT voucher_releases_status_check CHECK (status IN ('DRAFT', 'SCHEDULED', 'ACTIVE', 'PAUSED', 'ENDED')),
    CONSTRAINT voucher_releases_version_check CHECK (version >= 1),
    CONSTRAINT voucher_releases_program_id_fkey FOREIGN KEY (program_id) REFERENCES public.voucher_programs(id) ON DELETE RESTRICT,
    CONSTRAINT voucher_releases_assigned_staff_id_fkey FOREIGN KEY (assigned_staff_id) REFERENCES public.internal_accounts(id) ON DELETE RESTRICT,
    CONSTRAINT voucher_releases_published_by_fkey FOREIGN KEY (published_by) REFERENCES public.internal_accounts(id) ON DELETE RESTRICT
);

-- E03 · nguoi_nhan_voucher (7 cột, id PK + U1(release_id, customer_id))
CREATE TABLE public.voucher_recipients (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    release_id uuid NOT NULL,
    customer_id uuid NOT NULL,
    selected_by uuid NOT NULL,
    selected_at timestamptz DEFAULT now() NOT NULL,
    status varchar(20) DEFAULT 'SELECTED' NOT NULL,
    reason text,
    CONSTRAINT voucher_recipients_pkey PRIMARY KEY (id),
    CONSTRAINT voucher_recipients_release_customer_key UNIQUE (release_id, customer_id),
    CONSTRAINT voucher_recipients_status_check CHECK (status IN ('SELECTED', 'GRANTED', 'SKIPPED', 'FAILED')),
    CONSTRAINT voucher_recipients_release_id_fkey FOREIGN KEY (release_id) REFERENCES public.voucher_releases(id) ON DELETE RESTRICT,
    CONSTRAINT voucher_recipients_customer_id_fkey FOREIGN KEY (customer_id) REFERENCES public.customers(id) ON DELETE RESTRICT,
    CONSTRAINT voucher_recipients_selected_by_fkey FOREIGN KEY (selected_by) REFERENCES public.internal_accounts(id) ON DELETE RESTRICT
);

-- E04 · vi_voucher_khach_hang (U3 (id, customer_id) là đích FK ghép từ E05)
CREATE TABLE public.customer_vouchers (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    voucher_code varchar(32) NOT NULL,
    release_id uuid NOT NULL,
    customer_id uuid NOT NULL,
    issued_at timestamptz DEFAULT now() NOT NULL,
    expires_at timestamptz NOT NULL,
    status varchar(20) DEFAULT 'AVAILABLE' NOT NULL,
    CONSTRAINT customer_vouchers_lookup_code_check CHECK (voucher_code !~ '^[[:space:]]|[[:space:]]$' AND voucher_code <> ''),
    CONSTRAINT customer_vouchers_pkey PRIMARY KEY (id),
    CONSTRAINT customer_vouchers_release_customer_key UNIQUE (release_id, customer_id),
    CONSTRAINT customer_vouchers_voucher_code_key UNIQUE (voucher_code),
    CONSTRAINT customer_vouchers_id_customer_id_key UNIQUE (id, customer_id),
    CONSTRAINT customer_vouchers_status_check CHECK (status IN ('AVAILABLE', 'HELD', 'USED', 'EXPIRED')),
    CONSTRAINT customer_vouchers_expiry_check CHECK (expires_at > issued_at),
    CONSTRAINT customer_vouchers_release_id_fkey FOREIGN KEY (release_id) REFERENCES public.voucher_releases(id) ON DELETE RESTRICT,
    CONSTRAINT customer_vouchers_customer_id_fkey FOREIGN KEY (customer_id) REFERENCES public.customers(id) ON DELETE RESTRICT
);

-- E05 · su_dung_voucher (2 FK ghép F1 & F2 buộc chủ ví == chủ đơn ngay tầng DB!)
CREATE TABLE public.voucher_redemptions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    voucher_id uuid NOT NULL,
    order_id uuid NOT NULL,
    customer_id uuid NOT NULL,
    discount_amount bigint NOT NULL,
    status varchar(20) DEFAULT 'HELD' NOT NULL,
    held_at timestamptz DEFAULT now() NOT NULL,
    released_at timestamptz,
    used_at timestamptz,
    CONSTRAINT voucher_redemptions_pkey PRIMARY KEY (id),
    CONSTRAINT voucher_redemptions_order_id_key UNIQUE (order_id),
    CONSTRAINT voucher_redemptions_amount_check CHECK (discount_amount >= 0),
    CONSTRAINT voucher_redemptions_status_check CHECK (status IN ('HELD', 'USED', 'RELEASED')),
    CONSTRAINT voucher_redemptions_terminal_check CHECK (NOT (released_at IS NOT NULL AND used_at IS NOT NULL)),
    CONSTRAINT voucher_redemptions_voucher_customer_fkey FOREIGN KEY (voucher_id, customer_id) REFERENCES public.customer_vouchers(id, customer_id) ON DELETE RESTRICT,
    CONSTRAINT voucher_redemptions_order_customer_fkey FOREIGN KEY (order_id, customer_id) REFERENCES public.orders(id, customer_id) ON DELETE RESTRICT
);

-- D03 · hang_doi_email (đúng 1 trong 5 nguồn: order, customer_challenge, invitation, voucher, internal_challenge)
CREATE TABLE public.email_outbox (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    order_id uuid,
    customer_challenge_id uuid,
    invitation_id uuid,
    voucher_id uuid,
    internal_challenge_id uuid,
    event_type varchar(40) NOT NULL,
    dedup_key varchar(160) NOT NULL,
    recipient varchar(254) NOT NULL,
    payload jsonb NOT NULL,
    environment varchar(20) DEFAULT 'dev' NOT NULL,
    mail_mode varchar(12) DEFAULT 'LIVE' NOT NULL,
    status varchar(24) DEFAULT 'PENDING' NOT NULL,
    attempt_count integer DEFAULT 0 NOT NULL,
    next_attempt_at timestamptz DEFAULT now() NOT NULL,
    lease_until timestamptz,
    lease_token varchar(128),
    provider_message_id varchar(255),
    accepted_at timestamptz,
    last_error_code varchar(80),
    created_at timestamptz DEFAULT now() NOT NULL,
    updated_at timestamptz DEFAULT now() NOT NULL,
    CONSTRAINT email_outbox_pkey PRIMARY KEY (id),
    CONSTRAINT email_outbox_dedup_key_key UNIQUE (dedup_key),
    CONSTRAINT email_outbox_exactly_one_source_check CHECK (
        num_nonnulls(order_id, customer_challenge_id, invitation_id, voucher_id, internal_challenge_id) = 1
    ),
    CONSTRAINT email_outbox_mail_mode_check CHECK (mail_mode IN ('SANDBOX', 'LIVE')),
    CONSTRAINT email_outbox_status_check CHECK (status IN ('PENDING', 'SENDING', 'PROVIDER_ACCEPTED', 'FAILED_PERMANENT', 'OUTCOME_UNKNOWN', 'CANCELLED')),
    CONSTRAINT email_outbox_attempt_count_check CHECK (attempt_count >= 0),
    CONSTRAINT email_outbox_order_id_fkey FOREIGN KEY (order_id) REFERENCES public.orders(id) ON DELETE RESTRICT,
    CONSTRAINT email_outbox_customer_challenge_id_fkey FOREIGN KEY (customer_challenge_id) REFERENCES public.customer_challenges(id) ON DELETE RESTRICT,
    CONSTRAINT email_outbox_invitation_id_fkey FOREIGN KEY (invitation_id) REFERENCES public.staff_invitations(id) ON DELETE RESTRICT,
    CONSTRAINT email_outbox_voucher_id_fkey FOREIGN KEY (voucher_id) REFERENCES public.customer_vouchers(id) ON DELETE RESTRICT,
    CONSTRAINT email_outbox_internal_challenge_id_fkey FOREIGN KEY (internal_challenge_id) REFERENCES public.internal_challenges(id) ON DELETE RESTRICT
);

-- D04 · lan_gui_email
CREATE TABLE public.email_attempts (
    outbox_id uuid NOT NULL,
    attempt_no integer NOT NULL,
    status varchar(24) NOT NULL,
    provider_message_id varchar(255),
    error_code varchar(80),
    started_at timestamptz DEFAULT now() NOT NULL,
    finished_at timestamptz,
    CONSTRAINT email_attempts_pkey PRIMARY KEY (outbox_id, attempt_no),
    CONSTRAINT email_attempts_status_check CHECK (status IN ('REQUESTED', 'ACCEPTED', 'RETRYABLE', 'FAILED', 'UNKNOWN')),
    CONSTRAINT email_attempts_outbox_id_fkey FOREIGN KEY (outbox_id) REFERENCES public.email_outbox(id) ON DELETE RESTRICT
);

-- ============================================================================
-- F. Dữ liệu hỗ trợ còn lại (4 bảng: F02–F05)
-- ============================================================================

-- F02 · phien_chatbot (10 cột)
CREATE TABLE public.chat_sessions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    customer_id uuid,
    internal_account_id uuid,
    guest_token_hash varchar(128),
    scope varchar(16) NOT NULL,
    title varchar(200),
    context jsonb DEFAULT '{}'::jsonb NOT NULL,
    status varchar(20) DEFAULT 'ACTIVE' NOT NULL,
    expires_at timestamptz NOT NULL,
    created_at timestamptz DEFAULT now() NOT NULL,
    CONSTRAINT chat_sessions_pkey PRIMARY KEY (id),
    CONSTRAINT chat_sessions_owner_xor_check CHECK (
        num_nonnulls(customer_id, internal_account_id, guest_token_hash) = 1
    ),
    CONSTRAINT chat_sessions_scope_check CHECK (scope IN ('USER', 'ADMIN')),
    CONSTRAINT chat_sessions_scope_owner_check CHECK (
        (scope = 'ADMIN' AND internal_account_id IS NOT NULL AND customer_id IS NULL AND guest_token_hash IS NULL)
        OR (scope = 'USER' AND internal_account_id IS NULL)
    ),
    CONSTRAINT chat_sessions_status_check CHECK (status IN ('ACTIVE', 'ARCHIVED')),
    CONSTRAINT chat_sessions_customer_id_fkey FOREIGN KEY (customer_id) REFERENCES public.customers(id) ON DELETE RESTRICT,
    CONSTRAINT chat_sessions_internal_account_id_fkey FOREIGN KEY (internal_account_id) REFERENCES public.internal_accounts(id) ON DELETE RESTRICT
);

-- F03 · tin_nhan_chatbot
CREATE TABLE public.chat_messages (
    id bigint GENERATED ALWAYS AS IDENTITY (START WITH 1 INCREMENT BY 1) NOT NULL,
    session_id uuid NOT NULL,
    role varchar(20) NOT NULL,
    content text NOT NULL,
    "references" jsonb,
    model_name varchar(100),
    latency_ms integer,
    request_id varchar(100),
    created_at timestamptz DEFAULT now() NOT NULL,
    CONSTRAINT chat_messages_pkey PRIMARY KEY (id),
    CONSTRAINT chat_messages_role_check CHECK (role IN ('USER', 'ASSISTANT')),
    CONSTRAINT chat_messages_session_role_request_key UNIQUE (session_id, role, request_id),
    CONSTRAINT chat_messages_session_id_fkey FOREIGN KEY (session_id) REFERENCES public.chat_sessions(id) ON DELETE CASCADE
);

-- F04 · yeu_cau_xu_ly
CREATE TABLE public.operational_issues (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    issue_code varchar(24) NOT NULL,
    order_id uuid,
    variant_id text,
    reported_by uuid NOT NULL,
    reason text NOT NULL,
    status varchar(20) DEFAULT 'OPEN' NOT NULL,
    handled_by uuid,
    resolution text,
    created_at timestamptz DEFAULT now() NOT NULL,
    closed_at timestamptz,
    CONSTRAINT operational_issues_lookup_code_check CHECK (issue_code !~ '^[[:space:]]|[[:space:]]$' AND issue_code <> ''),
    CONSTRAINT operational_issues_pkey PRIMARY KEY (id),
    CONSTRAINT operational_issues_issue_code_key UNIQUE (issue_code),
    CONSTRAINT operational_issues_target_xor_check CHECK (num_nonnulls(order_id, variant_id) = 1),
    CONSTRAINT operational_issues_status_check CHECK (status IN ('OPEN', 'IN_REVIEW', 'RESOLVED', 'CLOSED')),
    CONSTRAINT operational_issues_order_id_fkey FOREIGN KEY (order_id) REFERENCES public.orders(id) ON DELETE RESTRICT,
    CONSTRAINT operational_issues_variant_id_fkey FOREIGN KEY (variant_id) REFERENCES public.product_variants(id) ON DELETE RESTRICT,
    CONSTRAINT operational_issues_reported_by_fkey FOREIGN KEY (reported_by) REFERENCES public.internal_accounts(id) ON DELETE RESTRICT,
    CONSTRAINT operational_issues_handled_by_fkey FOREIGN KEY (handled_by) REFERENCES public.internal_accounts(id) ON DELETE RESTRICT
);

-- F05 · nhat_ky_he_thong (12 cột: phân biệt CUSTOMER / INTERNAL / SYSTEM)
CREATE TABLE public.audit_logs (
    id bigint GENERATED ALWAYS AS IDENTITY (START WITH 1 INCREMENT BY 1) NOT NULL,
    actor_type varchar(16) NOT NULL,
    customer_id uuid,
    internal_account_id uuid,
    actor_role varchar(20),
    action varchar(100) NOT NULL,
    entity_type varchar(80) NOT NULL,
    entity_id text NOT NULL,
    changes jsonb DEFAULT '{}'::jsonb NOT NULL,
    reason varchar(255),
    request_id varchar(100) NOT NULL,
    created_at timestamptz DEFAULT now() NOT NULL,
    CONSTRAINT audit_logs_pkey PRIMARY KEY (id),
    CONSTRAINT audit_logs_actor_check CHECK (
        (actor_type = 'CUSTOMER' AND customer_id IS NOT NULL AND internal_account_id IS NULL)
        OR (actor_type = 'INTERNAL' AND internal_account_id IS NOT NULL AND customer_id IS NULL)
        OR (actor_type = 'SYSTEM' AND customer_id IS NULL AND internal_account_id IS NULL)
    ),
    CONSTRAINT audit_logs_customer_id_fkey FOREIGN KEY (customer_id) REFERENCES public.customers(id) ON DELETE RESTRICT,
    CONSTRAINT audit_logs_internal_account_id_fkey FOREIGN KEY (internal_account_id) REFERENCES public.internal_accounts(id) ON DELETE RESTRICT
);

-- ============================================================================
-- ERD v7 mục 3.1 · 6 chỉ mục P1 dưới đây và chỉ mục thứ 7 ở H02
-- ============================================================================

-- A05 P1: tối đa 1 địa chỉ mặc định mỗi khách hàng
CREATE UNIQUE INDEX customer_addresses_one_default_per_customer_idx
    ON public.customer_addresses (customer_id)
    WHERE is_default = true;

-- B05 P1: tối đa 1 ảnh chính mỗi sản phẩm
CREATE UNIQUE INDEX product_images_one_primary_per_product_idx
    ON public.product_images (product_id)
    WHERE is_primary = true;

-- D01 P1: tối đa 1 lần thử thanh toán đang hoạt động hoặc chờ đối soát mỗi đơn
CREATE UNIQUE INDEX payments_one_active_per_order_idx
    ON public.payments (order_id)
    WHERE status IN ('CREATING', 'PENDING', 'PROCESSING', 'REVIEW_REQUIRED');

-- D03 P1: tối đa 1 email xác nhận thu tiền thành công mỗi đơn
CREATE UNIQUE INDEX email_outbox_one_payment_succeeded_per_order_idx
    ON public.email_outbox (order_id)
    WHERE event_type = 'ORDER_PAYMENT_SUCCEEDED';

-- E05 P1: tối đa 1 lượt giữ hoặc đã dùng cho mỗi voucher trong ví
CREATE UNIQUE INDEX voucher_redemptions_one_active_per_voucher_idx
    ON public.voucher_redemptions (voucher_id)
    WHERE status IN ('HELD', 'USED');

-- G03 P1: tối đa 1 lời mời chưa kích hoạt & chưa thu hồi mỗi nhân viên
CREATE UNIQUE INDEX staff_invitations_one_pending_per_staff_idx
    ON public.staff_invitations (staff_account_id)
    WHERE activated_at IS NULL AND revoked_at IS NULL;

-- ============================================================================
-- Chỉ mục truy vấn bổ sung
-- ============================================================================
CREATE INDEX customer_sessions_customer_expires_idx ON public.customer_sessions (customer_id, expires_at);
CREATE INDEX customer_challenges_expires_idx ON public.customer_challenges (expires_at);
CREATE INDEX customer_addresses_customer_created_idx ON public.customer_addresses (customer_id, is_default DESC, created_at DESC);
CREATE INDEX internal_sessions_account_expires_idx ON public.internal_sessions (internal_account_id, expires_at);
CREATE INDEX internal_challenges_expires_idx ON public.internal_challenges (expires_at);
CREATE INDEX media_assets_purpose_target_idx ON public.media_assets (purpose, target_id);
CREATE INDEX media_assets_status_idx ON public.media_assets (status, updated_at);
CREATE INDEX categories_parent_idx ON public.categories (parent_id);
CREATE INDEX products_kind_status_idx ON public.products (kind, status);
CREATE INDEX products_category_status_idx ON public.products (category_id, status);
CREATE INDEX products_brand_idx ON public.products (brand_id);
CREATE INDEX product_variants_product_status_idx ON public.product_variants (product_id, status);
CREATE INDEX product_variants_list_price_idx ON public.product_variants (list_price);
CREATE INDEX product_images_variant_idx ON public.product_images (variant_id) WHERE variant_id IS NOT NULL;
CREATE INDEX inventory_reservations_status_expires_idx ON public.inventory_reservations (status, expires_at);
CREATE INDEX stock_movements_variant_created_idx ON public.stock_movements (variant_id, created_at DESC);
CREATE INDEX orders_customer_created_idx ON public.orders (customer_id, created_at DESC);
CREATE INDEX orders_status_deadline_idx ON public.orders (status, payment_deadline);
CREATE INDEX orders_staff_created_idx ON public.orders (assigned_staff_id, created_at DESC, id DESC) WHERE assigned_staff_id IS NOT NULL;
CREATE INDEX order_items_variant_idx ON public.order_items (variant_id);
CREATE INDEX order_status_history_order_created_idx ON public.order_status_history (order_id, created_at DESC);
CREATE INDEX order_assignments_order_created_idx ON public.order_assignments (order_id, created_at DESC);
CREATE INDEX payments_order_status_idx ON public.payments (order_id, status);
CREATE INDEX payment_events_status_next_attempt_idx ON public.payment_events (status, next_attempt_at);
CREATE INDEX email_outbox_status_next_attempt_idx ON public.email_outbox (status, next_attempt_at);
CREATE INDEX voucher_releases_channel_status_window_idx ON public.voucher_releases (channel, status, starts_at, ends_at);
CREATE INDEX voucher_releases_program_idx ON public.voucher_releases (program_id);
CREATE INDEX voucher_releases_staff_idx ON public.voucher_releases (assigned_staff_id) WHERE assigned_staff_id IS NOT NULL;
CREATE INDEX customer_vouchers_customer_status_idx ON public.customer_vouchers (customer_id, status, expires_at);
CREATE INDEX customer_vouchers_release_status_idx ON public.customer_vouchers (release_id, status);
CREATE INDEX chat_sessions_customer_scope_idx ON public.chat_sessions (customer_id, scope, created_at DESC);
CREATE INDEX chat_sessions_internal_scope_idx ON public.chat_sessions (internal_account_id, scope, created_at DESC);
CREATE INDEX chat_sessions_guest_scope_idx ON public.chat_sessions (guest_token_hash, scope);
CREATE INDEX chat_messages_session_created_idx ON public.chat_messages (session_id, created_at);
CREATE INDEX operational_issues_status_created_idx ON public.operational_issues (status, created_at DESC);
CREATE INDEX audit_logs_entity_created_idx ON public.audit_logs (entity_type, entity_id, created_at DESC);

-- Khởi tạo sẵn 2 vai trò nội bộ cố định (G01)
INSERT INTO public.internal_roles (role_code, name, description) VALUES
    ('STAFF', 'Nhân viên vận hành', 'Xử lý đơn hàng và đợt voucher được phân công, báo sự cố kho/đơn'),
    ('ADMIN', 'Quản trị viên', 'Toàn quyền quản trị hệ thống, nhân sự nội bộ, sản phẩm, voucher và báo cáo');

-- Giữ nguyên mã đã cấp khi cập nhật dữ liệu.
CREATE FUNCTION public.reject_lookup_code_change() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
    RAISE EXCEPTION 'Cannot change issued code on %', TG_TABLE_NAME
        USING ERRCODE = '23514', CONSTRAINT = TG_NAME;
END
$$;

CREATE TRIGGER customers_immutable_code BEFORE UPDATE OF customer_code ON public.customers
    FOR EACH ROW WHEN (OLD.customer_code IS DISTINCT FROM NEW.customer_code)
    EXECUTE FUNCTION public.reject_lookup_code_change();
CREATE TRIGGER internal_accounts_immutable_code BEFORE UPDATE OF employee_code ON public.internal_accounts
    FOR EACH ROW WHEN (OLD.employee_code IS DISTINCT FROM NEW.employee_code)
    EXECUTE FUNCTION public.reject_lookup_code_change();
CREATE TRIGGER categories_immutable_code BEFORE UPDATE OF category_code ON public.categories
    FOR EACH ROW WHEN (OLD.category_code IS DISTINCT FROM NEW.category_code)
    EXECUTE FUNCTION public.reject_lookup_code_change();
CREATE TRIGGER brands_immutable_code BEFORE UPDATE OF brand_code ON public.brands
    FOR EACH ROW WHEN (OLD.brand_code IS DISTINCT FROM NEW.brand_code)
    EXECUTE FUNCTION public.reject_lookup_code_change();
CREATE TRIGGER products_immutable_code BEFORE UPDATE OF product_code ON public.products
    FOR EACH ROW WHEN (OLD.product_code IS DISTINCT FROM NEW.product_code)
    EXECUTE FUNCTION public.reject_lookup_code_change();
CREATE TRIGGER payments_immutable_code BEFORE UPDATE OF transaction_code ON public.payments
    FOR EACH ROW WHEN (OLD.transaction_code IS DISTINCT FROM NEW.transaction_code)
    EXECUTE FUNCTION public.reject_lookup_code_change();
CREATE TRIGGER voucher_programs_immutable_code BEFORE UPDATE OF program_code ON public.voucher_programs
    FOR EACH ROW WHEN (OLD.program_code IS DISTINCT FROM NEW.program_code)
    EXECUTE FUNCTION public.reject_lookup_code_change();
CREATE TRIGGER voucher_releases_immutable_code BEFORE UPDATE OF code ON public.voucher_releases
    FOR EACH ROW WHEN (OLD.code IS DISTINCT FROM NEW.code)
    EXECUTE FUNCTION public.reject_lookup_code_change();
CREATE TRIGGER customer_vouchers_immutable_code BEFORE UPDATE OF voucher_code ON public.customer_vouchers
    FOR EACH ROW WHEN (OLD.voucher_code IS DISTINCT FROM NEW.voucher_code)
    EXECUTE FUNCTION public.reject_lookup_code_change();
CREATE TRIGGER operational_issues_immutable_code BEFORE UPDATE OF issue_code ON public.operational_issues
    FOR EACH ROW WHEN (OLD.issue_code IS DISTINCT FROM NEW.issue_code)
    EXECUTE FUNCTION public.reject_lookup_code_change();
CREATE TRIGGER orders_immutable_code BEFORE UPDATE OF order_number ON public.orders
    FOR EACH ROW WHEN (OLD.order_number IS DISTINCT FROM NEW.order_number)
    EXECUTE FUNCTION public.reject_lookup_code_change();
CREATE TRIGGER stock_movements_immutable_code BEFORE UPDATE OF id ON public.stock_movements
    FOR EACH ROW WHEN (OLD.id IS DISTINCT FROM NEW.id)
    EXECUTE FUNCTION public.reject_lookup_code_change();

-- Brand logos must reference READY images.
ALTER TABLE public.brands ALTER COLUMN logo_asset_id SET NOT NULL;

CREATE FUNCTION public.require_brand_image() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    PERFORM 1 FROM public.media_assets WHERE id = NEW.logo_asset_id
        AND purpose = 'BRAND' AND status = 'READY' AND visibility = 'PUBLIC_CATALOG'
        AND deleted_at IS NULL FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Brand requires a ready public logo' USING ERRCODE = '23514';
    END IF;
    RETURN NEW;
END $$;
CREATE TRIGGER brands_check_image BEFORE INSERT OR UPDATE OF logo_asset_id ON public.brands
    FOR EACH ROW EXECUTE FUNCTION public.require_brand_image();
UPDATE public.brands SET logo_asset_id = logo_asset_id;
CREATE FUNCTION public.protect_brand_image() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF EXISTS (SELECT 1 FROM public.brands WHERE logo_asset_id = OLD.id) THEN
        RAISE EXCEPTION 'Logo still in use' USING ERRCODE = '23514';
    END IF;
    RETURN NEW;
END $$;
CREATE TRIGGER media_protect_logo BEFORE UPDATE ON public.media_assets
    FOR EACH ROW WHEN (NEW.status <> 'READY' OR NEW.purpose <> 'BRAND'
    OR NEW.visibility <> 'PUBLIC_CATALOG' OR NEW.deleted_at IS NOT NULL)
    EXECUTE FUNCTION public.protect_brand_image();

CREATE SEQUENCE public.seq_conversation_code;
CREATE TABLE public.support_conversations (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    conversation_code varchar(24) NOT NULL UNIQUE CHECK (conversation_code ~ '^TV-[0-9]{6,}$'),
    customer_id uuid REFERENCES public.customers(id) ON DELETE RESTRICT,
    guest_token_hash varchar(128) CHECK (btrim(guest_token_hash) <> ''),
    chat_session_id uuid REFERENCES public.chat_sessions(id) ON DELETE SET NULL,
    subject varchar(200),
    status varchar(20) NOT NULL DEFAULT 'WAITING' CHECK (status IN ('WAITING','ACTIVE','CLOSED')),
    queued_at timestamptz NOT NULL DEFAULT now(),
    last_message_at timestamptz,
    closed_at timestamptz,
    version integer NOT NULL DEFAULT 1 CHECK (version >= 1),
    created_at timestamptz NOT NULL DEFAULT now(),
    CHECK (num_nonnulls(customer_id,guest_token_hash) = 1),
    CHECK ((status = 'CLOSED') = (closed_at IS NOT NULL)),
    CHECK (closed_at >= created_at)
);
CREATE INDEX support_queue_idx ON public.support_conversations(status,queued_at);
CREATE INDEX support_customer_idx ON public.support_conversations(customer_id,last_message_at);
CREATE TRIGGER support_immutable_code BEFORE UPDATE OF conversation_code ON public.support_conversations
    FOR EACH ROW WHEN (OLD.conversation_code IS DISTINCT FROM NEW.conversation_code)
    EXECUTE FUNCTION public.reject_lookup_code_change();

CREATE TABLE public.support_assignments (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    conversation_id uuid NOT NULL REFERENCES public.support_conversations(id) ON DELETE RESTRICT,
    staff_id uuid NOT NULL REFERENCES public.internal_accounts(id) ON DELETE RESTRICT,
    assigned_by uuid NOT NULL REFERENCES public.internal_accounts(id) ON DELETE RESTRICT,
    started_at timestamptz NOT NULL DEFAULT now(),
    ended_at timestamptz,
    end_reason varchar(255),
    CONSTRAINT support_assignments_pair_key UNIQUE(conversation_id,id),
    CHECK (ended_at >= started_at)
);
CREATE UNIQUE INDEX support_one_open_idx ON public.support_assignments(conversation_id) WHERE ended_at IS NULL;
CREATE INDEX support_staff_idx ON public.support_assignments(staff_id,ended_at);

CREATE TABLE public.support_messages (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    conversation_id uuid NOT NULL REFERENCES public.support_conversations(id) ON DELETE RESTRICT,
    sender_type varchar(16) NOT NULL,
    assignment_id uuid,
    content text NOT NULL CHECK (content ~ '[^[:space:]]'),
    idempotency_key uuid NOT NULL,
    read_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT support_messages_sender_fkey FOREIGN KEY(conversation_id,assignment_id)
        REFERENCES public.support_assignments(conversation_id,id) ON DELETE RESTRICT,
    CONSTRAINT support_messages_retry_key UNIQUE(conversation_id,idempotency_key),
    CHECK ((sender_type='CUSTOMER' AND assignment_id IS NULL)
        OR (sender_type='STAFF' AND assignment_id IS NOT NULL))
);
CREATE INDEX support_history_idx ON public.support_messages(conversation_id,id);

CREATE TABLE public.carts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    customer_id UUID NOT NULL UNIQUE REFERENCES public.customers(id) ON DELETE CASCADE,
    version INTEGER NOT NULL DEFAULT 1 CONSTRAINT carts_version_check CHECK (version > 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.cart_items (
    cart_id UUID NOT NULL REFERENCES public.carts(id) ON DELETE CASCADE,
    variant_id TEXT NOT NULL REFERENCES public.product_variants(id) ON DELETE RESTRICT,
    quantity INTEGER NOT NULL DEFAULT 1 CONSTRAINT cart_items_quantity_check CHECK (quantity BETWEEN 1 AND 10),
    selected BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (cart_id, variant_id)
);
CREATE INDEX cart_items_variant_idx ON public.cart_items (variant_id);

-- Snapshot standalone, applied only to a blank database.
-- Task 05 approved extension: independent website inbox (D05).
CREATE TABLE public.customer_notifications (
    id UUID DEFAULT gen_random_uuid() NOT NULL,
    customer_id UUID NOT NULL,
    event_type VARCHAR(40) NOT NULL,
    source_key VARCHAR(160) NOT NULL,
    title VARCHAR(160) NOT NULL,
    body VARCHAR(1000) NOT NULL,
    target_path VARCHAR(300) NOT NULL,
    read_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
    CONSTRAINT customer_notifications_pkey PRIMARY KEY (id),
    CONSTRAINT customer_notifications_source_key_key UNIQUE (source_key),
    CONSTRAINT customer_notifications_customer_id_fkey FOREIGN KEY (customer_id) REFERENCES public.customers(id) ON DELETE RESTRICT
);
CREATE INDEX customer_notifications_customer_created_idx ON public.customer_notifications (customer_id, created_at, id);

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

CREATE TABLE public.alembic_version (
    version_num varchar(32) NOT NULL,
    CONSTRAINT alembic_version_pkc PRIMARY KEY (version_num)
);
INSERT INTO public.alembic_version (version_num) VALUES ('0014_inventory_stocktakes');

COMMIT;
