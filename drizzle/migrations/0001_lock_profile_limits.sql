REVOKE ALL ON public.profiles FROM anon, authenticated;
GRANT SELECT ON public.profiles TO authenticated;
GRANT UPDATE (username, avatar_path, ai_enabled) ON public.profiles TO authenticated;

REVOKE ALL ON public.activities FROM anon;
REVOKE UPDATE ON public.activities FROM authenticated;
REVOKE ALL ON public.files FROM anon;
REVOKE ALL ON public.folders FROM anon;

CREATE OR REPLACE FUNCTION public.protect_profile()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF current_user IN ('authenticated', 'anon') THEN
    NEW.storage_limit := OLD.storage_limit;
    NEW.id := OLD.id;
    NEW.created_at := OLD.created_at;
  END IF;
  NEW.username := btrim(NEW.username);
  IF char_length(NEW.username) > 40 THEN RAISE EXCEPTION 'Username is too long'; END IF;
  IF NEW.avatar_path IS NOT NULL AND split_part(NEW.avatar_path, '/', 1) <> NEW.id::text THEN
    RAISE EXCEPTION 'Invalid avatar location';
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END $$;
CREATE TRIGGER profiles_protect BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.protect_profile();

UPDATE public.profiles SET storage_limit = 5368709120;
