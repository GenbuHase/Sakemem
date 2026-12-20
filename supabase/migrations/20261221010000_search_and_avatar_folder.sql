-- Sakemem: サーバー側全文フィルタ検索 RPC & アバター保存パスの auth.users.id 非露出化

-- 1. アバター保存用ランダムフォルダテーブル（オンボーディング中・profiles 作成前でも利用可能）
CREATE TABLE IF NOT EXISTS public.avatar_folders (
  user_id   uuid        PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  folder_id uuid        NOT NULL UNIQUE DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.avatar_folders ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "avatar_folders_select_own" ON public.avatar_folders;
CREATE POLICY "avatar_folders_select_own"
  ON public.avatar_folders
  FOR SELECT
  TO authenticated
  USING ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "avatar_folders_insert_own" ON public.avatar_folders;
CREATE POLICY "avatar_folders_insert_own"
  ON public.avatar_folders
  FOR INSERT
  TO authenticated
  WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "avatar_folders_delete_own" ON public.avatar_folders;
CREATE POLICY "avatar_folders_delete_own"
  ON public.avatar_folders
  FOR DELETE
  TO authenticated
  USING ((SELECT auth.uid()) = user_id);

CREATE OR REPLACE FUNCTION public.get_or_create_avatar_folder()
RETURNS uuid
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_folder_id uuid;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION '認証が必要です。' USING ERRCODE = '42501';
  END IF;

  INSERT INTO public.avatar_folders (user_id)
  VALUES (v_user_id)
  ON CONFLICT (user_id) DO NOTHING;

  SELECT folder_id
  INTO v_folder_id
  FROM public.avatar_folders
  WHERE user_id = v_user_id;

  RETURN v_folder_id;
END;
$$;

REVOKE ALL ON FUNCTION public.get_or_create_avatar_folder() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_or_create_avatar_folder() TO authenticated;

-- 2. Storage profile-images の RLS をランダムフォルダ UUID 対応（既存 auth.uid() フォルダとも後方互換）
DROP POLICY IF EXISTS "profile_images_select_own" ON storage.objects;
DROP POLICY IF EXISTS "profile_images_insert_own" ON storage.objects;
DROP POLICY IF EXISTS "profile_images_update_own" ON storage.objects;
DROP POLICY IF EXISTS "profile_images_delete_own" ON storage.objects;

CREATE POLICY "profile_images_select_own"
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'profile-images'
    AND (
      (storage.foldername(name))[1] = (SELECT auth.uid())::text
      OR (storage.foldername(name))[1] = (
        SELECT af.folder_id::text
        FROM public.avatar_folders AS af
        WHERE af.user_id = (SELECT auth.uid())
      )
    )
  );

CREATE POLICY "profile_images_insert_own"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'profile-images'
    AND (
      (storage.foldername(name))[1] = (SELECT auth.uid())::text
      OR (storage.foldername(name))[1] = (
        SELECT af.folder_id::text
        FROM public.avatar_folders AS af
        WHERE af.user_id = (SELECT auth.uid())
      )
    )
  );

CREATE POLICY "profile_images_update_own"
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'profile-images'
    AND (
      (storage.foldername(name))[1] = (SELECT auth.uid())::text
      OR (storage.foldername(name))[1] = (
        SELECT af.folder_id::text
        FROM public.avatar_folders AS af
        WHERE af.user_id = (SELECT auth.uid())
      )
    )
  )
  WITH CHECK (
    bucket_id = 'profile-images'
    AND (
      (storage.foldername(name))[1] = (SELECT auth.uid())::text
      OR (storage.foldername(name))[1] = (
        SELECT af.folder_id::text
        FROM public.avatar_folders AS af
        WHERE af.user_id = (SELECT auth.uid())
      )
    )
  );

CREATE POLICY "profile_images_delete_own"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'profile-images'
    AND (
      (storage.foldername(name))[1] = (SELECT auth.uid())::text
      OR (storage.foldername(name))[1] = (
        SELECT af.folder_id::text
        FROM public.avatar_folders AS af
        WHERE af.user_id = (SELECT auth.uid())
      )
    )
  );

-- 3. サーバー側全文フィルタ検索 RPC（SECURITY INVOKER で RLS 境界を維持）
CREATE OR REPLACE FUNCTION public.escape_ilike_pattern(p_input text)
RETURNS text
LANGUAGE sql
IMMUTABLE
STRICT
SET search_path = public
AS $$
  SELECT replace(replace(replace(p_input, '\', '\\'), '%', '\%'), '_', '\_');
$$;

CREATE OR REPLACE FUNCTION public.search_own_records(
  p_query text DEFAULT NULL,
  p_kind text DEFAULT 'all',
  p_category text DEFAULT NULL,
  p_limit integer DEFAULT 100,
  p_offset integer DEFAULT 0
)
RETURNS SETOF public.records
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  WITH normalized AS (
    SELECT
      NULLIF(btrim(p_query), '') AS q,
      CASE
        WHEN NULLIF(btrim(p_query), '') IS NULL THEN NULL
        ELSE '%' || public.escape_ilike_pattern(btrim(p_query)) || '%'
      END AS pattern
  )
  SELECT r.*
  FROM public.records AS r
  CROSS JOIN normalized AS n
  WHERE r.user_id = (SELECT auth.uid())
    AND (p_category IS NULL OR p_category = '' OR r.category = p_category)
    AND (
      p_kind IS NULL OR p_kind = 'all'
      OR (p_kind = 'drink' AND r.category <> 'food')
      OR (p_kind = 'food' AND r.category = 'food')
    )
    AND (
      n.pattern IS NULL
      OR r.name ILIKE n.pattern ESCAPE '\'
      OR COALESCE(r.producer, '') ILIKE n.pattern ESCAPE '\'
      OR COALESCE(r.sub_info, '') ILIKE n.pattern ESCAPE '\'
      OR COALESCE(r.place, '') ILIKE n.pattern ESCAPE '\'
      OR COALESCE(r.comment, '') ILIKE n.pattern ESCAPE '\'
      OR COALESCE(r.style, '') ILIKE n.pattern ESCAPE '\'
    )
  ORDER BY r.date DESC, r.created_at DESC, r.id DESC
  LIMIT greatest(1, least(COALESCE(p_limit, 100), 200))
  OFFSET greatest(0, COALESCE(p_offset, 0));
$$;

CREATE OR REPLACE FUNCTION public.search_own_records_count(
  p_query text DEFAULT NULL,
  p_kind text DEFAULT 'all',
  p_category text DEFAULT NULL
)
RETURNS bigint
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  WITH normalized AS (
    SELECT
      CASE
        WHEN NULLIF(btrim(p_query), '') IS NULL THEN NULL
        ELSE '%' || public.escape_ilike_pattern(btrim(p_query)) || '%'
      END AS pattern
  )
  SELECT count(*)
  FROM public.records AS r
  CROSS JOIN normalized AS n
  WHERE r.user_id = (SELECT auth.uid())
    AND (p_category IS NULL OR p_category = '' OR r.category = p_category)
    AND (
      p_kind IS NULL OR p_kind = 'all'
      OR (p_kind = 'drink' AND r.category <> 'food')
      OR (p_kind = 'food' AND r.category = 'food')
    )
    AND (
      n.pattern IS NULL
      OR r.name ILIKE n.pattern ESCAPE '\'
      OR COALESCE(r.producer, '') ILIKE n.pattern ESCAPE '\'
      OR COALESCE(r.sub_info, '') ILIKE n.pattern ESCAPE '\'
      OR COALESCE(r.place, '') ILIKE n.pattern ESCAPE '\'
      OR COALESCE(r.comment, '') ILIKE n.pattern ESCAPE '\'
      OR COALESCE(r.style, '') ILIKE n.pattern ESCAPE '\'
    );
$$;

REVOKE ALL ON FUNCTION public.search_own_records(text, text, text, integer, integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.search_own_records_count(text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.search_own_records(text, text, text, integer, integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.search_own_records_count(text, text, text) TO authenticated;
