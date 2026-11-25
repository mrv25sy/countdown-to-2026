-- Hide coupon codes from the public. Only admins can read coupons_json;
-- shoppers look up one coupon at a time by its exact code.

DROP POLICY IF EXISTS "public read settings" ON public.store_settings;
CREATE POLICY "public read settings" ON public.store_settings
  FOR SELECT USING (key <> 'coupons_json');

CREATE OR REPLACE FUNCTION public.get_coupon(p_code text) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT e
  FROM public.store_settings s,
       jsonb_array_elements(CASE WHEN s.value ~ '^\s*\[' THEN s.value::jsonb ELSE '[]'::jsonb END) e
  WHERE s.key = 'coupons_json'
    AND length(trim(coalesce(p_code, ''))) > 0
    AND upper(e->>'code') = upper(trim(p_code))
  LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.get_coupon(text) FROM public;
GRANT EXECUTE ON FUNCTION public.get_coupon(text) TO anon, authenticated;
