-- Existing v5 installations must attach READY brand images before upgrading.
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
