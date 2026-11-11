-- ============ PROFILES ============
CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  username text NOT NULL DEFAULT '',
  avatar_path text,
  storage_limit bigint NOT NULL DEFAULT 5368709120,
  ai_enabled boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.profiles TO authenticated;
GRANT UPDATE (username, avatar_path, ai_enabled) ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users read own profile" ON public.profiles FOR SELECT TO authenticated USING (auth.uid() = id);
CREATE POLICY "Users update own profile" ON public.profiles FOR UPDATE TO authenticated USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

-- ============ FOLDERS ============
CREATE TABLE public.folders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  name text NOT NULL,
  parent_id uuid REFERENCES public.folders(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX folders_user_parent_idx ON public.folders (user_id, parent_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.folders TO authenticated;
GRANT ALL ON public.folders TO service_role;
ALTER TABLE public.folders ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.owns_folder(_folder_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT _folder_id IS NULL OR EXISTS (SELECT 1 FROM public.folders WHERE id = _folder_id AND user_id = auth.uid());
$$;

CREATE POLICY "Users read own folders" ON public.folders FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "Users create own folders" ON public.folders FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid() AND public.owns_folder(parent_id));
CREATE POLICY "Users update own folders" ON public.folders FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid() AND public.owns_folder(parent_id) AND parent_id IS DISTINCT FROM id);
CREATE POLICY "Users delete own folders" ON public.folders FOR DELETE TO authenticated USING (user_id = auth.uid());

CREATE OR REPLACE FUNCTION public.validate_folder()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  NEW.name := btrim(NEW.name);
  IF char_length(NEW.name) < 1 OR char_length(NEW.name) > 120 THEN
    RAISE EXCEPTION 'Folder name must be between 1 and 120 characters';
  END IF;
  IF NEW.name ~ '[/\\<>:"|?*]' THEN
    RAISE EXCEPTION 'Folder name contains invalid characters';
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END $$;
CREATE TRIGGER folders_validate BEFORE INSERT OR UPDATE ON public.folders FOR EACH ROW EXECUTE FUNCTION public.validate_folder();

-- ============ FILES ============
CREATE TABLE public.files (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  folder_id uuid REFERENCES public.folders(id) ON DELETE SET NULL,
  original_name text NOT NULL,
  extension text NOT NULL DEFAULT '',
  category text NOT NULL DEFAULT 'other',
  mime_type text,
  size bigint NOT NULL,
  storage_path text NOT NULL UNIQUE,
  content_hash text,
  is_favorite boolean NOT NULL DEFAULT false,
  is_deleted boolean NOT NULL DEFAULT false,
  deleted_at timestamptz,
  last_opened_at timestamptz,
  ai_summary text,
  ai_tags text[],
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX files_user_active_idx ON public.files (user_id, is_deleted, created_at DESC);
CREATE INDEX files_user_folder_idx ON public.files (user_id, folder_id);
CREATE INDEX files_user_hash_idx ON public.files (user_id, content_hash);
CREATE INDEX files_user_opened_idx ON public.files (user_id, last_opened_at DESC NULLS LAST);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.files TO authenticated;
GRANT ALL ON public.files TO service_role;
ALTER TABLE public.files ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users read own files" ON public.files FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "Users add own files" ON public.files FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid() AND public.owns_folder(folder_id));
CREATE POLICY "Users update own files" ON public.files FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid() AND public.owns_folder(folder_id));
CREATE POLICY "Users delete own files" ON public.files FOR DELETE TO authenticated USING (user_id = auth.uid());

CREATE OR REPLACE FUNCTION public.file_category(_ext text)
RETURNS text LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT CASE
    WHEN _ext = 'pdf' THEN 'pdf'
    WHEN _ext IN ('jpg','jpeg','png','webp','gif','svg','bmp','heic','avif') THEN 'image'
    WHEN _ext IN ('doc','docx','odt','rtf') THEN 'word'
    WHEN _ext IN ('xls','xlsx','ods','csv') THEN 'excel'
    WHEN _ext IN ('ppt','pptx','odp') THEN 'powerpoint'
    WHEN _ext IN ('zip','rar','7z','tar','gz') THEN 'archive'
    WHEN _ext IN ('txt','md','json','xml') THEN 'text'
    ELSE 'other'
  END;
$$;

CREATE OR REPLACE FUNCTION public.allowed_extension(_ext text)
RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT _ext IN ('pdf','doc','docx','txt','rtf','csv','md','odt','xls','xlsx','ods','ppt','pptx','odp',
                  'jpg','jpeg','png','webp','gif','svg','bmp','heic','avif',
                  'zip','rar','7z','tar','gz','json','xml','mp3','wav','m4a','mp4','mov','webm');
$$;

CREATE OR REPLACE FUNCTION public.validate_file()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  NEW.original_name := btrim(NEW.original_name);
  IF char_length(NEW.original_name) < 1 OR char_length(NEW.original_name) > 255 THEN
    RAISE EXCEPTION 'File name must be between 1 and 255 characters';
  END IF;
  IF NEW.original_name ~ '[/\\<>:"|?*]' THEN
    RAISE EXCEPTION 'File name contains invalid characters';
  END IF;
  IF TG_OP = 'INSERT' THEN
    NEW.extension := lower(NEW.extension);
    IF NOT public.allowed_extension(NEW.extension) THEN
      RAISE EXCEPTION 'File type .% is not allowed', NEW.extension;
    END IF;
    IF NEW.size < 1 OR NEW.size > 52428800 THEN
      RAISE EXCEPTION 'Files must be between 1 byte and 50 MB';
    END IF;
    IF split_part(NEW.storage_path, '/', 1) <> NEW.user_id::text THEN
      RAISE EXCEPTION 'Invalid storage location';
    END IF;
    NEW.category := public.file_category(NEW.extension);
  ELSE
    -- immutable after upload
    NEW.extension := OLD.extension;
    NEW.size := OLD.size;
    NEW.storage_path := OLD.storage_path;
    NEW.user_id := OLD.user_id;
    NEW.category := OLD.category;
    NEW.content_hash := OLD.content_hash;
    IF NEW.is_deleted AND NOT OLD.is_deleted THEN NEW.deleted_at := now(); END IF;
    IF NOT NEW.is_deleted AND OLD.is_deleted THEN NEW.deleted_at := NULL; END IF;
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END $$;
CREATE TRIGGER files_validate BEFORE INSERT OR UPDATE ON public.files FOR EACH ROW EXECUTE FUNCTION public.validate_file();

-- ============ ACTIVITIES ============
CREATE TABLE public.activities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  action text NOT NULL,
  file_id uuid,
  folder_id uuid,
  description text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX activities_user_created_idx ON public.activities (user_id, created_at DESC);
GRANT SELECT, INSERT, DELETE ON public.activities TO authenticated;
GRANT ALL ON public.activities TO service_role;
ALTER TABLE public.activities ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users read own activity" ON public.activities FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "Users log own activity" ON public.activities FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid() AND action IN ('download','open'));
CREATE POLICY "Users clear own activity" ON public.activities FOR DELETE TO authenticated USING (user_id = auth.uid());

CREATE OR REPLACE FUNCTION public.log_file_activity()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.activities(user_id, action, file_id, folder_id, description)
    VALUES (NEW.user_id, 'upload', NEW.id, NEW.folder_id, 'Uploaded "' || NEW.original_name || '"');
  ELSIF TG_OP = 'DELETE' THEN
    INSERT INTO public.activities(user_id, action, file_id, description)
    VALUES (OLD.user_id, 'permanent_delete', OLD.id, 'Permanently deleted "' || OLD.original_name || '"');
    RETURN OLD;
  ELSE
    IF NEW.is_deleted AND NOT OLD.is_deleted THEN
      INSERT INTO public.activities(user_id, action, file_id, description) VALUES (NEW.user_id, 'delete', NEW.id, 'Moved "' || NEW.original_name || '" to Trash');
    ELSIF NOT NEW.is_deleted AND OLD.is_deleted THEN
      INSERT INTO public.activities(user_id, action, file_id, description) VALUES (NEW.user_id, 'restore', NEW.id, 'Restored "' || NEW.original_name || '"');
    END IF;
    IF NEW.original_name <> OLD.original_name THEN
      INSERT INTO public.activities(user_id, action, file_id, description) VALUES (NEW.user_id, 'rename', NEW.id, 'Renamed "' || OLD.original_name || '" to "' || NEW.original_name || '"');
    END IF;
    IF NEW.folder_id IS DISTINCT FROM OLD.folder_id AND NEW.is_deleted = OLD.is_deleted AND NOT NEW.is_deleted THEN
      INSERT INTO public.activities(user_id, action, file_id, folder_id, description) VALUES (NEW.user_id, 'move', NEW.id, NEW.folder_id,
        'Moved "' || NEW.original_name || '" to ' || COALESCE((SELECT '"' || name || '"' FROM public.folders WHERE id = NEW.folder_id), 'My Vault'));
    END IF;
    IF NEW.is_favorite <> OLD.is_favorite THEN
      INSERT INTO public.activities(user_id, action, file_id, description) VALUES (NEW.user_id, CASE WHEN NEW.is_favorite THEN 'favorite' ELSE 'unfavorite' END, NEW.id,
        CASE WHEN NEW.is_favorite THEN 'Starred "' ELSE 'Unstarred "' END || NEW.original_name || '"');
    END IF;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER files_activity AFTER INSERT OR UPDATE OR DELETE ON public.files FOR EACH ROW EXECUTE FUNCTION public.log_file_activity();

CREATE OR REPLACE FUNCTION public.log_folder_activity()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.activities(user_id, action, folder_id, description) VALUES (NEW.user_id, 'folder_create', NEW.id, 'Created folder "' || NEW.name || '"');
  ELSIF TG_OP = 'DELETE' THEN
    INSERT INTO public.activities(user_id, action, folder_id, description) VALUES (OLD.user_id, 'folder_delete', OLD.id, 'Deleted folder "' || OLD.name || '"');
    RETURN OLD;
  ELSIF NEW.name <> OLD.name THEN
    INSERT INTO public.activities(user_id, action, folder_id, description) VALUES (NEW.user_id, 'folder_rename', NEW.id, 'Renamed folder "' || OLD.name || '" to "' || NEW.name || '"');
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER folders_activity AFTER INSERT OR UPDATE OR DELETE ON public.folders FOR EACH ROW EXECUTE FUNCTION public.log_folder_activity();

-- ============ NEW USER SETUP ============
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  f text;
BEGIN
  INSERT INTO public.profiles (id, username)
  VALUES (NEW.id, COALESCE(NULLIF(NEW.raw_user_meta_data->>'username', ''), NULLIF(NEW.raw_user_meta_data->>'full_name', ''), split_part(NEW.email, '@', 1), 'User'));
  FOREACH f IN ARRAY ARRAY['Personal Documents','Education','Certificates','Resume','Projects','Photos','Work Documents','Other Documents'] LOOP
    INSERT INTO public.folders (user_id, name) VALUES (NEW.id, f);
  END LOOP;
  RETURN NEW;
END $$;
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ============ RPCs ============
CREATE OR REPLACE FUNCTION public.get_vault_stats()
RETURNS json LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public AS $$
  SELECT json_build_object(
    'total_files', COUNT(*) FILTER (WHERE NOT is_deleted),
    'used_bytes', COALESCE(SUM(size), 0),
    'active_bytes', COALESCE(SUM(size) FILTER (WHERE NOT is_deleted), 0),
    'trash_files', COUNT(*) FILTER (WHERE is_deleted),
    'trash_bytes', COALESCE(SUM(size) FILTER (WHERE is_deleted), 0),
    'pdf', COUNT(*) FILTER (WHERE NOT is_deleted AND category = 'pdf'),
    'image', COUNT(*) FILTER (WHERE NOT is_deleted AND category = 'image'),
    'word', COUNT(*) FILTER (WHERE NOT is_deleted AND category = 'word'),
    'excel', COUNT(*) FILTER (WHERE NOT is_deleted AND category = 'excel'),
    'powerpoint', COUNT(*) FILTER (WHERE NOT is_deleted AND category = 'powerpoint'),
    'archive', COUNT(*) FILTER (WHERE NOT is_deleted AND category = 'archive'),
    'other', COUNT(*) FILTER (WHERE NOT is_deleted AND category NOT IN ('pdf','image','word')),
    'favorites', COUNT(*) FILTER (WHERE NOT is_deleted AND is_favorite),
    'storage_limit', (SELECT storage_limit FROM public.profiles WHERE id = auth.uid())
  )
  FROM public.files WHERE user_id = auth.uid();
$$;

CREATE OR REPLACE FUNCTION public.get_folders_with_counts()
RETURNS TABLE (id uuid, name text, parent_id uuid, created_at timestamptz, updated_at timestamptz, file_count bigint, total_size bigint, subfolder_count bigint)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public AS $$
  SELECT f.id, f.name, f.parent_id, f.created_at, f.updated_at,
    (SELECT COUNT(*) FROM public.files x WHERE x.folder_id = f.id AND NOT x.is_deleted),
    (SELECT COALESCE(SUM(size),0) FROM public.files x WHERE x.folder_id = f.id AND NOT x.is_deleted),
    (SELECT COUNT(*) FROM public.folders c WHERE c.parent_id = f.id)
  FROM public.folders f
  WHERE f.user_id = auth.uid()
  ORDER BY f.name;
$$;

CREATE OR REPLACE FUNCTION public.delete_folder(_folder_id uuid, _mode text)
RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE
  _parent uuid;
BEGIN
  SELECT parent_id INTO _parent FROM public.folders WHERE id = _folder_id AND user_id = auth.uid();
  IF NOT FOUND THEN RAISE EXCEPTION 'Folder not found'; END IF;
  IF _mode = 'move' THEN
    UPDATE public.files SET folder_id = _parent WHERE folder_id = _folder_id AND user_id = auth.uid();
    UPDATE public.folders SET parent_id = _parent WHERE parent_id = _folder_id AND user_id = auth.uid();
  ELSIF _mode = 'trash' THEN
    WITH RECURSIVE tree AS (
      SELECT id FROM public.folders WHERE id = _folder_id AND user_id = auth.uid()
      UNION ALL
      SELECT c.id FROM public.folders c JOIN tree t ON c.parent_id = t.id WHERE c.user_id = auth.uid()
    )
    UPDATE public.files SET is_deleted = true, folder_id = NULL
    WHERE user_id = auth.uid() AND folder_id IN (SELECT id FROM tree);
  ELSE
    RAISE EXCEPTION 'Invalid mode';
  END IF;
  DELETE FROM public.folders WHERE id = _folder_id AND user_id = auth.uid();
END $$;

GRANT EXECUTE ON FUNCTION public.get_vault_stats() TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_folders_with_counts() TO authenticated;
GRANT EXECUTE ON FUNCTION public.delete_folder(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.owns_folder(uuid) TO authenticated;

-- ============ STORAGE POLICIES (bucket: vault) ============
CREATE POLICY "Vault owners read" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'vault' AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY "Vault owners upload" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'vault' AND (storage.foldername(name))[1] = auth.uid()::text AND public.allowed_extension(lower(storage.extension(name))));
CREATE POLICY "Vault owners update" ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'vault' AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY "Vault owners delete" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'vault' AND (storage.foldername(name))[1] = auth.uid()::text);
