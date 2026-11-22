-- VICE STORE — complete database setup.
-- Paste into a fresh Supabase project's SQL Editor and run once.
-- Then create a private storage bucket "product-images" and upload brand/logo-red.png,
-- brand/logo-white.png and brand/payment-qr.jpg. Products/bundles can be re-added from /admin.

-- ROLES ----------------------------------------------------------------
CREATE TYPE public.app_role AS ENUM ('admin', 'user');
CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  UNIQUE (user_id, role)
);
GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own roles" ON public.user_roles FOR SELECT TO authenticated USING (user_id = auth.uid());

CREATE FUNCTION public.has_role(_user_id uuid, _role public.app_role) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS
$$ SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role) $$;

-- Only the owner email becomes admin.
CREATE FUNCTION public.first_user_admin() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF lower(NEW.email) = 'vicemanger26@gmail.com' THEN
    INSERT INTO public.user_roles(user_id, role) VALUES (NEW.id, 'admin');
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER on_auth_user_created_admin AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.first_user_admin();

-- PRODUCTS & BUNDLES ---------------------------------------------------
CREATE TABLE public.products (
  id text PRIMARY KEY,
  name text NOT NULL,
  price numeric NOT NULL DEFAULT 0,
  sale_price numeric,
  images text[] NOT NULL DEFAULT '{}',
  colors jsonb NOT NULL DEFAULT '[]',
  sizes text[] NOT NULL DEFAULT '{}',
  category text NOT NULL DEFAULT 'tee',
  type text NOT NULL DEFAULT 'single',
  drop_name text,
  in_stock boolean NOT NULL DEFAULT true,
  coming_soon boolean NOT NULL DEFAULT false,
  badge text,
  description text,
  details jsonb NOT NULL DEFAULT '[]',
  sort integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.bundles (
  id text PRIMARY KEY,
  name text NOT NULL,
  product_ids text[] NOT NULL DEFAULT '{}',
  price numeric NOT NULL DEFAULT 0,
  sort integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.products, public.bundles TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.products, public.bundles TO authenticated;
GRANT ALL ON public.products, public.bundles TO service_role;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bundles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "public read products" ON public.products FOR SELECT USING (true);
CREATE POLICY "admin write products" ON public.products FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "public read bundles" ON public.bundles FOR SELECT USING (true);
CREATE POLICY "admin write bundles" ON public.bundles FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- STORE SETTINGS (payment info, logo + QR file paths) ------------------
CREATE TABLE public.store_settings (
  key text PRIMARY KEY, value text NOT NULL, updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.store_settings TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.store_settings TO authenticated;
GRANT ALL ON public.store_settings TO service_role;
ALTER TABLE public.store_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "public read settings" ON public.store_settings FOR SELECT USING (true);
CREATE POLICY "admin write settings" ON public.store_settings FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
INSERT INTO public.store_settings(key, value) VALUES
  ('payment_name', 'souha ghandour'),
  ('payment_address', '0fb817f99955a1fb3b671ccbce1d6434'),
  ('payment_qr_path', 'brand/payment-qr.jpg'),
  ('logo_red_path', 'brand/logo-red.png'),
  ('logo_white_path', 'brand/logo-white.png');

-- CUSTOMER PROFILES (optional accounts) --------------------------------
CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text, phone text, governorate text, address text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own profile read" ON public.profiles FOR SELECT TO authenticated USING (id = auth.uid());
CREATE POLICY "own profile insert" ON public.profiles FOR INSERT TO authenticated WITH CHECK (id = auth.uid());
CREATE POLICY "own profile update" ON public.profiles FOR UPDATE TO authenticated USING (id = auth.uid()) WITH CHECK (id = auth.uid());
CREATE POLICY "admin read profiles" ON public.profiles FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));

-- ORDERS ---------------------------------------------------------------
CREATE TABLE public.orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_code text NOT NULL,
  user_id uuid,                -- set when a signed-in customer orders; NULL for guests
  items jsonb NOT NULL DEFAULT '[]',
  total numeric NOT NULL DEFAULT 0,
  name text NOT NULL,
  phone text NOT NULL,
  governorate text NOT NULL,
  address text NOT NULL,
  notes text,
  status text NOT NULL DEFAULT 'Pending',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX orders_user_id_idx ON public.orders(user_id);

-- Sequential order codes: #VC-101, #VC-102, ... Postgres sequences never hand out the same number twice.
CREATE SEQUENCE IF NOT EXISTS public.order_code_seq START 101;
CREATE UNIQUE INDEX IF NOT EXISTS orders_order_code_key ON public.orders(order_code);
CREATE OR REPLACE FUNCTION public.next_order_code() RETURNS text
LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path = public AS
$$ SELECT '#VC-' || nextval('public.order_code_seq')::text $$;
GRANT EXECUTE ON FUNCTION public.next_order_code() TO anon, authenticated;
GRANT INSERT ON public.orders TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.orders TO authenticated;
GRANT ALL ON public.orders TO service_role;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
CREATE POLICY "anyone places order" ON public.orders FOR INSERT TO anon, authenticated
  WITH CHECK (status = 'Pending' AND length(name) < 200 AND length(address) < 1000);
CREATE POLICY "order owner must match" ON public.orders AS RESTRICTIVE FOR INSERT TO anon, authenticated
  WITH CHECK (user_id IS NULL OR user_id = auth.uid());
CREATE POLICY "own orders read" ON public.orders FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "admin reads orders" ON public.orders FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "admin updates orders" ON public.orders FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "admin deletes orders" ON public.orders FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'admin'));

-- Guest order tracking by order code, and customer cancel while Pending.
CREATE FUNCTION public.order_statuses(codes text[]) RETURNS TABLE(order_code text, status text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS
$$ SELECT o.order_code, o.status FROM public.orders o WHERE o.order_code = ANY(codes) LIMIT 100 $$;
CREATE FUNCTION public.cancel_order(code text) RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path = public AS
$$ UPDATE public.orders SET status = 'Canceled' WHERE order_code = code AND lower(status) = 'pending' $$;
GRANT EXECUTE ON FUNCTION public.order_statuses(text[]), public.cancel_order(text) TO anon, authenticated;

-- STORAGE --------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public, file_size_limit) VALUES ('product-images', 'product-images', false, 10485760)
ON CONFLICT (id) DO NOTHING;
CREATE POLICY "view product images" ON storage.objects FOR SELECT USING (bucket_id = 'product-images');
CREATE POLICY "admin upload product images" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'product-images' AND public.has_role(auth.uid(), 'admin'));
CREATE POLICY "admin delete product images" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'product-images' AND public.has_role(auth.uid(), 'admin'));

-- PRODUCT RATINGS (1–5 stars, signed-in customers only) -----------------
CREATE TABLE IF NOT EXISTS public.product_ratings (
  product_id text NOT NULL,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  stars smallint NOT NULL CHECK (stars BETWEEN 1 AND 5),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (product_id, user_id)
);
GRANT SELECT ON public.product_ratings TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.product_ratings TO authenticated;
GRANT ALL ON public.product_ratings TO service_role;
ALTER TABLE public.product_ratings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "public read ratings" ON public.product_ratings FOR SELECT USING (true);
CREATE POLICY "own rating insert" ON public.product_ratings FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
CREATE POLICY "own rating update" ON public.product_ratings FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "own rating delete" ON public.product_ratings FOR DELETE TO authenticated USING (user_id = auth.uid());

-- PROFILE PHOTOS + STORE INBOX -----------------------------------------
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS avatar_url text;
CREATE TABLE IF NOT EXISTS public.broadcast_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL CHECK (length(title) BETWEEN 1 AND 200),
  body text NOT NULL CHECK (length(body) BETWEEN 1 AND 5000),
  tag text,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.broadcast_messages TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.broadcast_messages TO authenticated;
GRANT ALL ON public.broadcast_messages TO service_role;
ALTER TABLE public.broadcast_messages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "anyone reads messages" ON public.broadcast_messages FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "admin writes messages" ON public.broadcast_messages FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "users upload own avatar" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'product-images' AND (storage.foldername(name))[1] = 'avatars' AND (storage.foldername(name))[2] = auth.uid()::text);
CREATE POLICY "users read own avatar" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'product-images' AND (storage.foldername(name))[1] = 'avatars' AND (storage.foldername(name))[2] = auth.uid()::text);
CREATE POLICY "users update own avatar" ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'product-images' AND (storage.foldername(name))[1] = 'avatars' AND (storage.foldername(name))[2] = auth.uid()::text);

-- PRODUCT FAVORITES ----------------------------------------------------
CREATE TABLE IF NOT EXISTS public.product_favorites (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  product_id text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, product_id)
);
GRANT SELECT, INSERT, DELETE ON public.product_favorites TO authenticated;
GRANT ALL ON public.product_favorites TO service_role;
ALTER TABLE public.product_favorites ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own favorites read" ON public.product_favorites FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "own favorites insert" ON public.product_favorites FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
CREATE POLICY "own favorites delete" ON public.product_favorites FOR DELETE TO authenticated USING (user_id = auth.uid());

-- ===== Optional stock counts =====
-- products.stock: NULL = unlimited. Orders subtract pieces; Canceled/Declined orders give them back.
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS stock integer CHECK (stock IS NULL OR stock >= 0);

ALTER TABLE public.products ADD COLUMN IF NOT EXISTS size_stock jsonb;

CREATE OR REPLACE FUNCTION public.order_stock_apply(_items jsonb, _sign integer) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE line jsonb; pc jsonb; q integer; sz text;
BEGIN
  FOR line IN SELECT * FROM jsonb_array_elements(COALESCE(_items, '[]'::jsonb)) LOOP
    IF jsonb_typeof(line->'pieces') <> 'array' THEN CONTINUE; END IF;
    q := COALESCE((line->>'qty')::integer, 1);
    FOR pc IN SELECT * FROM jsonb_array_elements(line->'pieces') LOOP
      sz := COALESCE(pc->>'size', '');
      -- Per-size stock when this size is listed
      UPDATE public.products
         SET size_stock = jsonb_set(size_stock, ARRAY[sz], to_jsonb(GREATEST((size_stock->>sz)::integer - _sign * q, 0)))
       WHERE id = pc->>'productId' AND size_stock ? sz;
      -- Otherwise whole-product stock
      UPDATE public.products
         SET stock = GREATEST(stock - _sign * q, 0)
       WHERE id = pc->>'productId' AND stock IS NOT NULL AND NOT (COALESCE(size_stock, '{}'::jsonb) ? sz);
      -- Sold out when nothing is left anywhere; back in stock when pieces return
      UPDATE public.products p
         SET in_stock = CASE
           WHEN (p.stock IS NOT NULL AND p.stock = 0 AND p.size_stock IS NULL)
             OR (p.size_stock IS NOT NULL AND NOT EXISTS (SELECT 1 FROM jsonb_each_text(p.size_stock) e WHERE e.value::integer > 0)
                 AND jsonb_array_length(to_jsonb(p.sizes)) <= (SELECT count(*) FROM jsonb_object_keys(p.size_stock))) THEN false
           WHEN _sign < 0 AND NOT p.coming_soon THEN true ELSE p.in_stock END
       WHERE p.id = pc->>'productId' AND (p.stock IS NOT NULL OR p.size_stock IS NOT NULL);
    END LOOP;
  END LOOP;
END $$;
REVOKE EXECUTE ON FUNCTION public.order_stock_apply(jsonb, integer) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.order_stock_trigger() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE was_out boolean; is_out boolean;
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.status NOT IN ('Canceled', 'Declined') THEN PERFORM public.order_stock_apply(NEW.items, 1); END IF;
    RETURN NEW;
  END IF;
  was_out := OLD.status IN ('Canceled', 'Declined');
  is_out := NEW.status IN ('Canceled', 'Declined');
  IF NOT was_out AND is_out THEN PERFORM public.order_stock_apply(OLD.items, -1);
  ELSIF was_out AND NOT is_out THEN PERFORM public.order_stock_apply(NEW.items, 1); END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS orders_stock ON public.orders;
CREATE TRIGGER orders_stock AFTER INSERT OR UPDATE OF status ON public.orders
  FOR EACH ROW EXECUTE FUNCTION public.order_stock_trigger();

-- ORDER ACCESS TOKENS (run once) ----------------------------------------
-- Order lookups/cancels require the per-order secret token (or ownership), not just the guessable order code.
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS access_token uuid NOT NULL DEFAULT gen_random_uuid();
CREATE UNIQUE INDEX IF NOT EXISTS orders_access_token_key ON public.orders(access_token);
DROP FUNCTION IF EXISTS public.order_statuses(text[]);
DROP FUNCTION IF EXISTS public.cancel_order(text);
CREATE OR REPLACE FUNCTION public.order_statuses(tokens uuid[]) RETURNS TABLE(order_code text, status text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS
$$ SELECT o.order_code, o.status FROM public.orders o WHERE o.access_token = ANY(tokens) LIMIT 100 $$;
CREATE OR REPLACE FUNCTION public.cancel_order(code text, token uuid) RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path = public AS
$$ UPDATE public.orders SET status = 'Canceled'
   WHERE order_code = code AND lower(status) = 'pending'
     AND ((token IS NOT NULL AND access_token = token) OR (auth.uid() IS NOT NULL AND user_id = auth.uid())) $$;
REVOKE ALL ON FUNCTION public.order_statuses(uuid[]), public.cancel_order(text, uuid) FROM public;
GRANT EXECUTE ON FUNCTION public.order_statuses(uuid[]), public.cancel_order(text, uuid) TO anon, authenticated;

-- Server-side order total check. Run once in your database's SQL editor.
-- Every new order's total is recomputed from the real product/bundle prices and the
-- coupon rules in store_settings.coupons_json; a mismatching total is rejected.
CREATE OR REPLACE FUNCTION public.verify_order_total() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  it jsonb; c jsonb; cats jsonb; sg jsonb;
  unit numeric; qty int; cat text;
  subtotal numeric := 0; elig_items int := 0; elig_total numeric := 0; all_items int := 0;
  discount numeric := 0; code text; cust int; expected numeric;
BEGIN
  FOR it IN SELECT * FROM jsonb_array_elements(COALESCE(NEW.items, '[]'::jsonb)) LOOP
    IF it->>'kind' = 'coupon' THEN code := upper(it->>'code'); CONTINUE; END IF;
    IF it->>'kind' NOT IN ('single', 'bundle') THEN CONTINUE; END IF;
    qty := GREATEST(1, COALESCE((it->>'qty')::int, 1));
    IF it->>'kind' = 'bundle' THEN
      SELECT price INTO unit FROM bundles WHERE id = it->>'bundleId';
      cat := 'bundle';
    ELSE
      SELECT CASE WHEN sale_price IS NOT NULL AND sale_price < price THEN sale_price ELSE price END, category
        INTO unit, cat FROM products WHERE id = it->'pieces'->0->>'productId';
      IF it->>'suggestionId' IS NOT NULL AND unit IS NOT NULL THEN
        SELECT e INTO sg FROM store_settings s, jsonb_array_elements(s.value::jsonb) e
          WHERE s.key = 'suggestions_json' AND e->>'id' = it->>'suggestionId'
            AND e->>'productId' = it->'pieces'->0->>'productId'
            AND COALESCE((e->>'active')::boolean, false) LIMIT 1;
        IF sg IS NOT NULL AND sg->>'price' IS NOT NULL AND (sg->>'price')::numeric > 0
           AND (sg->>'price')::numeric < unit
           AND EXISTS (SELECT 1 FROM jsonb_array_elements(NEW.items) o, jsonb_array_elements(o->'pieces') pc
                       WHERE o->>'kind' IN ('single','bundle') AND o->>'suggestionId' IS NULL
                         AND (sg->'triggerIds') ? (pc->>'productId')) THEN
          unit := (sg->>'price')::numeric;
        END IF;
        sg := NULL;
      END IF;
    END IF;
    IF unit IS NULL THEN RAISE EXCEPTION 'PRICE_MISMATCH: unknown item'; END IF;
    subtotal := subtotal + unit * qty;
    all_items := all_items + qty;
    it := jsonb_set(it, '{cat}', to_jsonb(cat));
    -- remember lines for coupon eligibility
    PERFORM set_config('vice.lines', COALESCE(current_setting('vice.lines', true), '') || cat || ':' || qty || ':' || (unit * qty) || ';', true);
  END LOOP;

  IF code IS NOT NULL THEN
    SELECT e INTO c FROM store_settings s, jsonb_array_elements(s.value::jsonb) e
      WHERE s.key = 'coupons_json' AND upper(e->>'code') = code LIMIT 1;
    IF c IS NULL OR NOT COALESCE((c->>'active')::boolean, false) THEN RAISE EXCEPTION 'COUPON_INVALID'; END IF;
    IF c->>'startsAt' IS NOT NULL AND now() < (c->>'startsAt')::timestamptz THEN RAISE EXCEPTION 'COUPON_INVALID'; END IF;
    IF c->>'endsAt' IS NOT NULL AND now() > (c->>'endsAt')::timestamptz THEN RAISE EXCEPTION 'COUPON_INVALID'; END IF;
    IF auth.uid() IS NOT NULL THEN
      cust := (('x' || substr(replace(auth.uid()::text, '-', ''), 1, 8))::bit(32)::bigint & 4294967295) % 90000 + 10000;
    END IF;
    IF c->>'audience' = 'members' AND auth.uid() IS NULL THEN RAISE EXCEPTION 'COUPON_INVALID'; END IF;
    IF c->>'audience' = 'guests' AND auth.uid() IS NOT NULL THEN RAISE EXCEPTION 'COUPON_INVALID'; END IF;
    IF jsonb_array_length(COALESCE(c->'customerIds', '[]')) > 0 AND (cust IS NULL OR NOT (c->'customerIds') @> to_jsonb(cust)) THEN
      RAISE EXCEPTION 'COUPON_INVALID';
    END IF;
    IF COALESCE((c->>'oncePerCustomer')::boolean, false) THEN
      IF auth.uid() IS NULL OR EXISTS (SELECT 1 FROM orders o, jsonb_array_elements(o.items) x
          WHERE o.user_id = auth.uid() AND x->>'kind' = 'coupon' AND upper(x->>'code') = code) THEN
        RAISE EXCEPTION 'COUPON_INVALID';
      END IF;
    END IF;
    cats := COALESCE(c->'categories', '[]');
    SELECT COALESCE(sum(split_part(l, ':', 2)::int), 0), COALESCE(sum(split_part(l, ':', 3)::numeric), 0)
      INTO elig_items, elig_total
      FROM unnest(string_to_array(current_setting('vice.lines', true), ';')) l
      WHERE l <> '' AND (jsonb_array_length(cats) = 0 OR cats ? split_part(l, ':', 1));
    IF elig_items = 0 OR elig_items < COALESCE((c->>'minItems')::int, 0)
       OR subtotal < COALESCE((c->>'minSpend')::numeric, 0) THEN RAISE EXCEPTION 'COUPON_INVALID'; END IF;
    IF c->>'type' = 'percent' THEN discount := round(elig_total * LEAST(100, (c->>'value')::numeric) / 100);
    ELSE discount := LEAST(elig_total, (c->>'value')::numeric); END IF;
  END IF;
  PERFORM set_config('vice.lines', '', true);

  expected := GREATEST(0, subtotal - GREATEST(0, discount));
  IF abs(COALESCE(NEW.total, -1) - expected) > 0.01 THEN
    RAISE EXCEPTION 'PRICE_MISMATCH: expected %', expected;
  END IF;
  NEW.total := expected;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS verify_order_total ON public.orders;
CREATE TRIGGER verify_order_total BEFORE INSERT ON public.orders
  FOR EACH ROW EXECUTE FUNCTION public.verify_order_total();
