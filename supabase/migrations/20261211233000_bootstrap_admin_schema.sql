-- Bootstrap schema required by the admin app on a new Supabase project.
-- Safe to run more than once. Does not create or promote an admin user.

BEGIN;

DO $$
BEGIN
  CREATE TYPE public.app_role AS ENUM ('admin', 'moderator', 'customer');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END
$$;

CREATE TABLE IF NOT EXISTS public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL DEFAULT 'customer',
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = _user_id
      AND role::text = _role::text
  )
$$;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = auth.uid()
      AND role::text = 'admin'
  )
$$;

REVOKE ALL ON FUNCTION public.has_role(uuid, public.app_role) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.is_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated;

-- Restore profile/order links if they were removed. Existing rows receive NULL;
-- deleted user associations cannot be inferred here.
ALTER TABLE public.categories
  ADD COLUMN IF NOT EXISTS display_order integer NOT NULL DEFAULT 0;

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS name text;

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS user_id uuid;

CREATE UNIQUE INDEX IF NOT EXISTS profiles_user_id_key
  ON public.profiles(user_id);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conrelid = 'public.profiles'::regclass
      AND conname = 'profiles_user_id_fkey'
  ) THEN
    ALTER TABLE public.profiles
      ADD CONSTRAINT profiles_user_id_fkey
      FOREIGN KEY (user_id)
      REFERENCES auth.users(id)
      ON DELETE CASCADE
      NOT VALID;
  END IF;
END
$$;

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS user_id uuid;

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS customer_name text,
  ADD COLUMN IF NOT EXISTS customer_email text,
  ADD COLUMN IF NOT EXISTS customer_mobile text;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conrelid = 'public.orders'::regclass
      AND conname = 'orders_user_id_fkey'
  ) THEN
    ALTER TABLE public.orders
      ADD CONSTRAINT orders_user_id_fkey
      FOREIGN KEY (user_id)
      REFERENCES public.profiles(user_id)
      ON DELETE SET NULL
      NOT VALID;
  END IF;
END
$$;

CREATE TABLE IF NOT EXISTS public.messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  subject text NOT NULL DEFAULT '',
  content text NOT NULL DEFAULT '',
  is_read boolean NOT NULL DEFAULT false,
  is_resolved boolean NOT NULL DEFAULT false,
  admin_reply text,
  replied_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.site_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  key text UNIQUE NOT NULL,
  value jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.promotions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  description text,
  discount_type text NOT NULL DEFAULT 'percentage',
  discount_value numeric NOT NULL DEFAULT 0,
  code text UNIQUE,
  start_date timestamptz,
  end_date timestamptz,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.inbox_conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  user_name text,
  user_email text,
  category text NOT NULL DEFAULT 'primary'
    CHECK (category IN ('primary', 'orders', 'support', 'spam', 'archived')),
  status text NOT NULL DEFAULT 'open'
    CHECK (status IN ('open', 'pending', 'resolved')),
  last_message text,
  last_message_type text NOT NULL DEFAULT 'text'
    CHECK (last_message_type IN ('text', 'image')),
  last_message_at timestamptz DEFAULT now(),
  unread_count integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.inbox_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL
    REFERENCES public.inbox_conversations(id) ON DELETE CASCADE,
  sender_type text NOT NULL CHECK (sender_type IN ('user', 'admin')),
  message_type text NOT NULL DEFAULT 'text'
    CHECK (message_type IN ('text', 'image')),
  message text,
  image_url text,
  is_read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.payment_gateways (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  type text NOT NULL DEFAULT 'custom',
  account_type text DEFAULT 'personal',
  account_number text,
  account_name text,
  is_active boolean DEFAULT true,
  display_order integer DEFAULT 0,
  additional_info jsonb DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.subcategories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id uuid NOT NULL REFERENCES public.categories(id) ON DELETE CASCADE,
  name text NOT NULL,
  slug text NOT NULL,
  is_active boolean DEFAULT true,
  display_order integer DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.delivery_offers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  offer_type text NOT NULL,
  description text,
  min_subtotal numeric,
  is_active boolean DEFAULT true,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.delivery_offer_products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  offer_id uuid NOT NULL REFERENCES public.delivery_offers(id) ON DELETE CASCADE,
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  created_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.order_payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  payment_type text NOT NULL,
  payment_status text NOT NULL DEFAULT 'pending',
  product_total numeric NOT NULL DEFAULT 0,
  delivery_fee numeric NOT NULL DEFAULT 0,
  delivery_discount numeric NOT NULL DEFAULT 0,
  final_amount_to_pay numeric NOT NULL DEFAULT 0,
  paid_amount numeric NOT NULL DEFAULT 0,
  remaining_amount numeric NOT NULL DEFAULT 0,
  payment_method text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.product_images (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  image_role text NOT NULL DEFAULT 'gallery'
    CHECK (image_role IN ('gallery', 'thumbnail')),
  image_type text NOT NULL DEFAULT 'original'
    CHECK (image_type IN ('mobile', 'tablet', 'desktop', 'original')),
  image_url text NOT NULL,
  sort_order integer DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.category_images (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id uuid NOT NULL REFERENCES public.categories(id) ON DELETE CASCADE,
  image_type text NOT NULL DEFAULT 'original'
    CHECK (image_type IN ('mobile', 'desktop', 'original')),
  image_url text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.subcategory_images (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  subcategory_id uuid NOT NULL
    REFERENCES public.subcategories(id) ON DELETE CASCADE,
  image_type text NOT NULL DEFAULT 'original'
    CHECK (image_type IN ('mobile', 'desktop', 'original')),
  image_url text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.banner_images (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  banner_position text NOT NULL
    CHECK (banner_position IN ('home_top', 'campaign', 'footer')),
  device_type text NOT NULL CHECK (device_type IN ('mobile', 'desktop')),
  image_url text NOT NULL,
  sort_order integer DEFAULT 0,
  is_active boolean DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.payment_proofs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  payment_method text NOT NULL
    CHECK (payment_method IN ('bkash', 'nagad', 'card', 'other')),
  transaction_id text NOT NULL,
  payer_mobile_number text NOT NULL,
  screenshot_url text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.hero_banners (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  subtitle text,
  description text,
  badge_text text,
  image_url text,
  button_text text,
  button_link text,
  secondary_button_text text,
  secondary_button_link text,
  is_active boolean DEFAULT true,
  display_order integer DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.floating_bar (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  message text NOT NULL,
  background_color text,
  text_color text,
  link_text text,
  link_url text,
  is_active boolean DEFAULT true,
  display_order integer DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.pages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL,
  title text NOT NULL,
  content text NOT NULL DEFAULT '',
  meta_description text,
  is_active boolean DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.social_links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  platform text NOT NULL,
  url text,
  is_active boolean DEFAULT true,
  display_order integer DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.customer_actions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid,
  session_id text NOT NULL,
  action_type text NOT NULL,
  page_url text,
  product_id uuid REFERENCES public.products(id) ON DELETE SET NULL,
  metadata jsonb DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.product_views (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL,
  user_id uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.active_visitors (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id text NOT NULL,
  user_id uuid,
  page_url text,
  product_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_active_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.tracking_audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid,
  action text NOT NULL,
  details jsonb DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DO $$
DECLARE
  v_table text;
BEGIN
  FOREACH v_table IN ARRAY ARRAY[
    'messages', 'site_settings', 'promotions', 'payment_gateways',
    'subcategories', 'delivery_offers', 'order_payments',
    'hero_banners', 'floating_bar', 'pages', 'social_links'
  ] LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS bootstrap_updated_at ON public.%I', v_table);
    EXECUTE format(
      'CREATE TRIGGER bootstrap_updated_at BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column()',
      v_table
    );
  END LOOP;
END
$$;

CREATE INDEX IF NOT EXISTS idx_inbox_conversations_user_id
  ON public.inbox_conversations(user_id);
CREATE INDEX IF NOT EXISTS idx_inbox_conversations_category
  ON public.inbox_conversations(category);
CREATE INDEX IF NOT EXISTS idx_inbox_conversations_last_message_at
  ON public.inbox_conversations(last_message_at DESC);
CREATE INDEX IF NOT EXISTS idx_inbox_messages_conversation_id
  ON public.inbox_messages(conversation_id);
CREATE INDEX IF NOT EXISTS idx_inbox_messages_created_at
  ON public.inbox_messages(created_at);
CREATE INDEX IF NOT EXISTS idx_product_images_product_id
  ON public.product_images(product_id);
CREATE INDEX IF NOT EXISTS idx_category_images_category_id
  ON public.category_images(category_id);
CREATE INDEX IF NOT EXISTS idx_subcategory_images_subcategory_id
  ON public.subcategory_images(subcategory_id);
CREATE INDEX IF NOT EXISTS idx_payment_proofs_order_id
  ON public.payment_proofs(order_id);
CREATE INDEX IF NOT EXISTS idx_customer_actions_created_at
  ON public.customer_actions(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_customer_actions_action_type
  ON public.customer_actions(action_type);
CREATE INDEX IF NOT EXISTS idx_customer_actions_session_id
  ON public.customer_actions(session_id);
CREATE INDEX IF NOT EXISTS idx_customer_actions_user_id
  ON public.customer_actions(user_id);
CREATE INDEX IF NOT EXISTS idx_tracking_audit_logs_created_at
  ON public.tracking_audit_logs(created_at DESC);

ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.promotions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inbox_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inbox_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_gateways ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subcategories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.delivery_offers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.delivery_offer_products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.category_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subcategory_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.banner_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_proofs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hero_banners ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.floating_bar ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.social_links ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customer_actions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_views ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.active_visitors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tracking_audit_logs ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE
  v_table text;
  v_policy text := 'bootstrap_admin_access';
BEGIN
  FOREACH v_table IN ARRAY ARRAY[
    'user_roles', 'messages', 'site_settings', 'promotions',
    'inbox_conversations', 'inbox_messages', 'payment_gateways',
    'subcategories', 'delivery_offers', 'delivery_offer_products',
    'order_payments', 'product_images', 'category_images',
    'subcategory_images', 'banner_images', 'payment_proofs',
    'hero_banners', 'floating_bar', 'pages', 'social_links',
    'customer_actions', 'product_views', 'active_visitors',
    'tracking_audit_logs'
  ] LOOP
    IF to_regclass(format('public.%I', v_table)) IS NOT NULL THEN
      IF NOT EXISTS (
        SELECT 1
        FROM pg_policies p
        WHERE p.schemaname = 'public'
          AND p.tablename = v_table
          AND p.policyname = v_policy
      ) THEN
        EXECUTE format(
          'CREATE POLICY %I ON public.%I FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin())',
          v_policy,
          v_table
        );
      END IF;
      EXECUTE format(
        'GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.%I TO authenticated',
        v_table
      );
    END IF;
  END LOOP;

  FOREACH v_table IN ARRAY ARRAY[
    'profiles', 'orders', 'order_items', 'products',
    'categories', 'reviews', 'notifications'
  ] LOOP
    IF to_regclass(format('public.%I', v_table)) IS NOT NULL
      AND NOT EXISTS (
        SELECT 1
        FROM pg_policies p
        WHERE p.schemaname = 'public'
          AND p.tablename = v_table
          AND p.policyname = v_policy
      )
    THEN
      EXECUTE format(
        'CREATE POLICY %I ON public.%I FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin())',
        v_policy,
        v_table
      );
    END IF;
  END LOOP;
END
$$;

GRANT USAGE ON TYPE public.app_role TO authenticated;

DROP POLICY IF EXISTS bootstrap_public_read ON public.site_settings;
CREATE POLICY bootstrap_public_read ON public.site_settings
  FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS bootstrap_public_read ON public.promotions;
CREATE POLICY bootstrap_public_read ON public.promotions
  FOR SELECT TO anon, authenticated USING (is_active = true);
DROP POLICY IF EXISTS bootstrap_public_read ON public.social_links;
CREATE POLICY bootstrap_public_read ON public.social_links
  FOR SELECT TO anon, authenticated USING (is_active = true);
DROP POLICY IF EXISTS bootstrap_public_read ON public.payment_gateways;
CREATE POLICY bootstrap_public_read ON public.payment_gateways
  FOR SELECT TO anon, authenticated USING (is_active = true);
DROP POLICY IF EXISTS bootstrap_public_read ON public.delivery_offers;
CREATE POLICY bootstrap_public_read ON public.delivery_offers
  FOR SELECT TO anon, authenticated USING (is_active = true);
DROP POLICY IF EXISTS bootstrap_public_read ON public.delivery_offer_products;
CREATE POLICY bootstrap_public_read ON public.delivery_offer_products
  FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS bootstrap_public_read ON public.subcategories;
CREATE POLICY bootstrap_public_read ON public.subcategories
  FOR SELECT TO anon, authenticated USING (is_active = true);
DROP POLICY IF EXISTS bootstrap_public_read ON public.hero_banners;
CREATE POLICY bootstrap_public_read ON public.hero_banners
  FOR SELECT TO anon, authenticated USING (is_active = true);
DROP POLICY IF EXISTS bootstrap_public_read ON public.floating_bar;
CREATE POLICY bootstrap_public_read ON public.floating_bar
  FOR SELECT TO anon, authenticated USING (is_active = true);
DROP POLICY IF EXISTS bootstrap_public_read ON public.pages;
CREATE POLICY bootstrap_public_read ON public.pages
  FOR SELECT TO anon, authenticated USING (is_active = true);
DROP POLICY IF EXISTS bootstrap_public_read ON public.product_images;
CREATE POLICY bootstrap_public_read ON public.product_images
  FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS bootstrap_public_read ON public.category_images;
CREATE POLICY bootstrap_public_read ON public.category_images
  FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS bootstrap_public_read ON public.subcategory_images;
CREATE POLICY bootstrap_public_read ON public.subcategory_images
  FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS bootstrap_public_read ON public.banner_images;
CREATE POLICY bootstrap_public_read ON public.banner_images
  FOR SELECT TO anon, authenticated USING (is_active = true);

DROP POLICY IF EXISTS bootstrap_public_insert ON public.customer_actions;
CREATE POLICY bootstrap_public_insert ON public.customer_actions
  FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS bootstrap_public_insert ON public.product_views;
CREATE POLICY bootstrap_public_insert ON public.product_views
  FOR INSERT TO anon, authenticated WITH CHECK (true);
GRANT SELECT ON TABLE public.site_settings, public.promotions, public.social_links,
  public.payment_gateways, public.delivery_offers, public.delivery_offer_products,
  public.subcategories, public.hero_banners, public.floating_bar, public.pages,
  public.product_images, public.category_images, public.subcategory_images,
  public.banner_images TO anon;
GRANT INSERT ON TABLE public.customer_actions, public.product_views TO anon;

DROP POLICY IF EXISTS bootstrap_user_messages_select ON public.messages;
CREATE POLICY bootstrap_user_messages_select ON public.messages
  FOR SELECT TO authenticated
  USING (auth.uid() = user_id OR public.is_admin());
DROP POLICY IF EXISTS bootstrap_user_messages_insert ON public.messages;
CREATE POLICY bootstrap_user_messages_insert ON public.messages
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS bootstrap_inbox_conversation_select ON public.inbox_conversations;
CREATE POLICY bootstrap_inbox_conversation_select ON public.inbox_conversations
  FOR SELECT TO authenticated
  USING (auth.uid() = user_id OR public.is_admin());
DROP POLICY IF EXISTS bootstrap_inbox_conversation_insert ON public.inbox_conversations;
CREATE POLICY bootstrap_inbox_conversation_insert ON public.inbox_conversations
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS bootstrap_inbox_message_select ON public.inbox_messages;
CREATE POLICY bootstrap_inbox_message_select ON public.inbox_messages
  FOR SELECT TO authenticated
  USING (
    public.is_admin() OR EXISTS (
      SELECT 1
      FROM public.inbox_conversations c
      WHERE c.id = inbox_messages.conversation_id
        AND c.user_id = auth.uid()
    )
  );
DROP POLICY IF EXISTS bootstrap_inbox_message_insert ON public.inbox_messages;
CREATE POLICY bootstrap_inbox_message_insert ON public.inbox_messages
  FOR INSERT TO authenticated
  WITH CHECK (
    sender_type = 'user' AND EXISTS (
      SELECT 1
      FROM public.inbox_conversations c
      WHERE c.id = inbox_messages.conversation_id
        AND c.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS bootstrap_payment_proof_select ON public.payment_proofs;
CREATE POLICY bootstrap_payment_proof_select ON public.payment_proofs
  FOR SELECT TO authenticated
  USING (
    public.is_admin() OR EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = payment_proofs.order_id AND o.user_id = auth.uid()
    )
  );
DROP POLICY IF EXISTS bootstrap_payment_proof_insert ON public.payment_proofs;
CREATE POLICY bootstrap_payment_proof_insert ON public.payment_proofs
  FOR INSERT TO authenticated
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.orders o
    WHERE o.id = payment_proofs.order_id AND o.user_id = auth.uid()
  ));

INSERT INTO storage.buckets (id, name, public)
VALUES
  ('inbox-images', 'inbox-images', true),
  ('product-images', 'product-images', true),
  ('category-images', 'category-images', true),
  ('subcategory-images', 'subcategory-images', true),
  ('banner-images', 'banner-images', true),
  ('payment-proofs', 'payment-proofs', false)
ON CONFLICT (id) DO NOTHING;

-- Run once after creating the owner account, replacing the placeholder with its auth.users UUID:
-- INSERT INTO public.user_roles (user_id, role) VALUES ('<owner-user-uuid>', 'admin');

DROP POLICY IF EXISTS bootstrap_product_images_read ON storage.objects;
CREATE POLICY bootstrap_product_images_read ON storage.objects
  FOR SELECT USING (bucket_id = 'product-images');
DROP POLICY IF EXISTS bootstrap_product_images_manage ON storage.objects;
CREATE POLICY bootstrap_product_images_manage ON storage.objects
  FOR ALL TO authenticated
  USING (bucket_id = 'product-images' AND public.is_admin())
  WITH CHECK (bucket_id = 'product-images' AND public.is_admin());

DROP POLICY IF EXISTS bootstrap_inbox_images_read ON storage.objects;
CREATE POLICY bootstrap_inbox_images_read ON storage.objects
  FOR SELECT USING (bucket_id = 'inbox-images');
DROP POLICY IF EXISTS bootstrap_inbox_images_insert ON storage.objects;
CREATE POLICY bootstrap_inbox_images_insert ON storage.objects
  FOR INSERT TO authenticated WITH CHECK (bucket_id = 'inbox-images');
DROP POLICY IF EXISTS bootstrap_inbox_images_delete ON storage.objects;
CREATE POLICY bootstrap_inbox_images_delete ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'inbox-images' AND public.is_admin());

DROP POLICY IF EXISTS bootstrap_category_images_read ON storage.objects;
CREATE POLICY bootstrap_category_images_read ON storage.objects
  FOR SELECT USING (bucket_id = 'category-images');
DROP POLICY IF EXISTS bootstrap_category_images_manage ON storage.objects;
CREATE POLICY bootstrap_category_images_manage ON storage.objects
  FOR ALL TO authenticated
  USING (bucket_id = 'category-images' AND public.is_admin())
  WITH CHECK (bucket_id = 'category-images' AND public.is_admin());

DROP POLICY IF EXISTS bootstrap_subcategory_images_read ON storage.objects;
CREATE POLICY bootstrap_subcategory_images_read ON storage.objects
  FOR SELECT USING (bucket_id = 'subcategory-images');
DROP POLICY IF EXISTS bootstrap_subcategory_images_manage ON storage.objects;
CREATE POLICY bootstrap_subcategory_images_manage ON storage.objects
  FOR ALL TO authenticated
  USING (bucket_id = 'subcategory-images' AND public.is_admin())
  WITH CHECK (bucket_id = 'subcategory-images' AND public.is_admin());

DROP POLICY IF EXISTS bootstrap_banner_images_read ON storage.objects;
CREATE POLICY bootstrap_banner_images_read ON storage.objects
  FOR SELECT USING (bucket_id = 'banner-images');
DROP POLICY IF EXISTS bootstrap_banner_images_manage ON storage.objects;
CREATE POLICY bootstrap_banner_images_manage ON storage.objects
  FOR ALL TO authenticated
  USING (bucket_id = 'banner-images' AND public.is_admin())
  WITH CHECK (bucket_id = 'banner-images' AND public.is_admin());

DROP POLICY IF EXISTS bootstrap_payment_proofs_read ON storage.objects;
CREATE POLICY bootstrap_payment_proofs_read ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'payment-proofs' AND (
      public.is_admin() OR auth.uid()::text = (storage.foldername(name))[1]
    )
  );
DROP POLICY IF EXISTS bootstrap_payment_proofs_insert ON storage.objects;
CREATE POLICY bootstrap_payment_proofs_insert ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'payment-proofs' AND auth.uid()::text = (storage.foldername(name))[1]
  );
DROP POLICY IF EXISTS bootstrap_payment_proofs_manage ON storage.objects;
CREATE POLICY bootstrap_payment_proofs_manage ON storage.objects
  FOR ALL TO authenticated
  USING (bucket_id = 'payment-proofs' AND public.is_admin())
  WITH CHECK (bucket_id = 'payment-proofs' AND public.is_admin());

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime'
        AND schemaname = 'public'
        AND tablename = 'inbox_conversations'
    ) THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.inbox_conversations;
    END IF;
    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime'
        AND schemaname = 'public'
        AND tablename = 'inbox_messages'
    ) THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.inbox_messages;
    END IF;
  END IF;
END
$$;

ALTER TABLE public.inbox_conversations REPLICA IDENTITY FULL;
ALTER TABLE public.inbox_messages REPLICA IDENTITY FULL;

NOTIFY pgrst, 'reload schema';

COMMIT;
