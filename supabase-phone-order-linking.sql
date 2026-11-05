-- Run once in your database's SQL Editor (new query, name it "phone-order-linking").
-- Links guest orders to accounts by device token AND by phone number.

-- Same number in any Syrian format: +963 933.. / 00963 933.. / 0933.. -> 933..
CREATE OR REPLACE FUNCTION public.normalize_sy_phone(p text) RETURNS text
LANGUAGE sql IMMUTABLE AS $$
  SELECT NULLIF(regexp_replace(regexp_replace(regexp_replace(regexp_replace(COALESCE(p, ''), '\D', '', 'g'), '^00', ''), '^963', ''), '^0+', ''), '')
$$;

-- 1) Instant link at checkout: a guest order with a registered phone joins that account.
CREATE OR REPLACE FUNCTION public.auto_link_order_by_phone() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE uid uuid; n integer;
BEGIN
  IF NEW.user_id IS NOT NULL OR public.normalize_sy_phone(NEW.phone) IS NULL THEN RETURN NULL; END IF;
  SELECT count(*), min(id::text)::uuid INTO n, uid FROM public.profiles
   WHERE public.normalize_sy_phone(phone) = public.normalize_sy_phone(NEW.phone);
  -- Linked after the insert so the guest checkout's own security check still passes.
  IF n = 1 THEN UPDATE public.orders SET user_id = uid WHERE id = NEW.id AND user_id IS NULL; END IF;
  RETURN NULL;
END $$;
DROP TRIGGER IF EXISTS orders_auto_link_phone ON public.orders;
CREATE TRIGGER orders_auto_link_phone AFTER INSERT ON public.orders
  FOR EACH ROW EXECUTE FUNCTION public.auto_link_order_by_phone();

-- 2) Retroactive link at sign-in / profile save: token match + phone match, unclaimed only.
CREATE OR REPLACE FUNCTION public.claim_orders(tokens uuid[]) RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE n integer; a integer := 0; ph text;
BEGIN
  IF auth.uid() IS NULL THEN RETURN 0; END IF;
  UPDATE public.orders SET user_id = auth.uid()
   WHERE user_id IS NULL AND access_token = ANY(COALESCE(tokens, '{}'));
  GET DIAGNOSTICS n = ROW_COUNT;
  SELECT public.normalize_sy_phone(phone) INTO ph FROM public.profiles WHERE id = auth.uid();
  IF ph IS NOT NULL AND (SELECT count(*) FROM public.profiles WHERE public.normalize_sy_phone(phone) = ph) = 1 THEN
    UPDATE public.orders SET user_id = auth.uid()
     WHERE user_id IS NULL AND public.normalize_sy_phone(phone) = ph;
    GET DIAGNOSTICS a = ROW_COUNT;
  END IF;
  RETURN n + a;
END $$;
REVOKE ALL ON FUNCTION public.claim_orders(uuid[]) FROM public;
GRANT EXECUTE ON FUNCTION public.claim_orders(uuid[]) TO authenticated;
