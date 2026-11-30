-- Admin role is granted only after the designated email address is confirmed.
CREATE OR REPLACE FUNCTION public.handle_first_admin()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $$
BEGIN
  IF lower(NEW.email) = 'vicestore.syr@gmail.com' AND NEW.email_confirmed_at IS NOT NULL THEN
    INSERT INTO public.user_roles(user_id, role) VALUES (NEW.id, 'admin') ON CONFLICT DO NOTHING;
  END IF;
  RETURN NEW;
END $$;
--> statement-breakpoint
DROP TRIGGER IF EXISTS on_auth_user_created_admin ON auth.users;
--> statement-breakpoint
CREATE TRIGGER on_auth_user_created_admin AFTER INSERT OR UPDATE OF email, email_confirmed_at ON auth.users FOR EACH ROW EXECUTE FUNCTION public.handle_first_admin();
--> statement-breakpoint
DELETE FROM public.user_roles r WHERE r.role = 'admin' AND NOT EXISTS (
  SELECT 1 FROM auth.users u WHERE u.id = r.user_id AND lower(u.email) = 'vicestore.syr@gmail.com' AND u.email_confirmed_at IS NOT NULL
);
