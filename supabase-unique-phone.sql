-- One account per phone number (checkout/guest orders are NOT affected).
-- Run once in the store database SQL editor.
CREATE OR REPLACE FUNCTION public.phone_taken(p_phone text, p_exclude uuid DEFAULT NULL)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE regexp_replace(coalesce(phone,''), '\D', '', 'g') = regexp_replace(coalesce(p_phone,''), '\D', '', 'g')
      AND coalesce(p_phone,'') <> ''
      AND (p_exclude IS NULL OR id <> p_exclude)
  );
$$;
GRANT EXECUTE ON FUNCTION public.phone_taken(text, uuid) TO anon, authenticated;

-- Hard guarantee at database level (fails if duplicates already exist; clean them first).
CREATE UNIQUE INDEX IF NOT EXISTS profiles_phone_unique
  ON public.profiles (regexp_replace(phone, '\D', '', 'g'))
  WHERE phone IS NOT NULL AND phone <> '';
