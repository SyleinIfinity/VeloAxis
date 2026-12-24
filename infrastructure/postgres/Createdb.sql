-- VeloAxis Lab (source-test) · PostgreSQL · Alembic 0006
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
    verified boolean DEFAULT false NOT NULL,
    avatar uuid,
    CONSTRAINT verified_has_email CHECK (((NOT verified) OR (email IS NOT NULL)))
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
    logo_asset_id uuid
);

CREATE TABLE public.categories (
    id text NOT NULL,
    name text NOT NULL,
    cover uuid
);

CREATE TABLE public.products (
    id text NOT NULL,
    name text NOT NULL,
    category text NOT NULL,
    description text NOT NULL,
    specs jsonb NOT NULL,
    brand text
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
    CONSTRAINT product_variants_check CHECK ((original >= price)),
    CONSTRAINT product_variants_price_check CHECK ((price > 0))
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
    CONSTRAINT inventories_stock_check CHECK ((stock >= 0))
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
    CONSTRAINT orders_total_check CHECK ((total > 0))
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

-- Email và hội thoại

CREATE TABLE public.email_outbox (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    order_id uuid NOT NULL,
    recipient text NOT NULL,
    status text DEFAULT 'pending'::text NOT NULL,
    attempts integer DEFAULT 0 NOT NULL,
    available_at timestamp with time zone DEFAULT now() NOT NULL,
    lease_until timestamp with time zone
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

ALTER TABLE ONLY public.categories
    ADD CONSTRAINT categories_pkey PRIMARY KEY (id);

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

ALTER TABLE ONLY public.products
    ADD CONSTRAINT products_pkey PRIMARY KEY (id);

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
INSERT INTO public.alembic_version (version_num) VALUES ('0006');

COMMIT;
