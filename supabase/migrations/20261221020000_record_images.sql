-- Sakemem: 記録への写真添付（private バケット + RLS + 署名 URL、Service Role Key 不要）

-- 1. records.image_path 列の追加
ALTER TABLE public.records
  ADD COLUMN IF NOT EXISTS image_path text;

COMMENT ON COLUMN public.records.image_path IS 'record-images バケット内のオブジェクトパス（例: <folder_uuid>/<file_uuid>.webp）';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'records_image_path_max_length'
      AND conrelid = 'public.records'::regclass
  ) THEN
    ALTER TABLE public.records
      ADD CONSTRAINT records_image_path_max_length
      CHECK (image_path IS NULL OR char_length(image_path) <= 200) NOT VALID;
  END IF;
END;
$$;

-- 2. 非公開バケット record-images の作成
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'record-images',
  'record-images',
  false,
  2097152,
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO NOTHING;

-- 3. 公開/限定公開記録の画像か判定する SECURITY DEFINER ヘルパー（boolean のみ返却）
CREATE OR REPLACE FUNCTION public.is_record_image_shareable(
  p_object_name text
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.records AS r
    WHERE r.image_path = p_object_name
      AND r.visibility IN ('unlisted', 'public')
  );
$$;

REVOKE ALL ON FUNCTION public.is_record_image_shareable(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_record_image_shareable(text) TO anon, authenticated;

-- 4. storage.objects RLS ポリシー（record-images）
DROP POLICY IF EXISTS "record_images_select_allowed" ON storage.objects;
DROP POLICY IF EXISTS "record_images_insert_own" ON storage.objects;
DROP POLICY IF EXISTS "record_images_update_own" ON storage.objects;
DROP POLICY IF EXISTS "record_images_delete_own" ON storage.objects;

CREATE POLICY "record_images_select_allowed"
  ON storage.objects
  FOR SELECT
  TO anon, authenticated
  USING (
    bucket_id = 'record-images'
    AND (
      public.is_record_image_shareable(name)
      OR (
        (SELECT auth.uid()) IS NOT NULL
        AND (
          (storage.foldername(name))[1] = (SELECT auth.uid())::text
          OR (storage.foldername(name))[1] = (
            SELECT af.folder_id::text
            FROM public.avatar_folders AS af
            WHERE af.user_id = (SELECT auth.uid())
          )
        )
      )
    )
  );

CREATE POLICY "record_images_insert_own"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'record-images'
    AND (
      (storage.foldername(name))[1] = (SELECT auth.uid())::text
      OR (storage.foldername(name))[1] = (
        SELECT af.folder_id::text
        FROM public.avatar_folders AS af
        WHERE af.user_id = (SELECT auth.uid())
      )
    )
  );

CREATE POLICY "record_images_update_own"
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'record-images'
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
    bucket_id = 'record-images'
    AND (
      (storage.foldername(name))[1] = (SELECT auth.uid())::text
      OR (storage.foldername(name))[1] = (
        SELECT af.folder_id::text
        FROM public.avatar_folders AS af
        WHERE af.user_id = (SELECT auth.uid())
      )
    )
  );

CREATE POLICY "record_images_delete_own"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'record-images'
    AND (
      (storage.foldername(name))[1] = (SELECT auth.uid())::text
      OR (storage.foldername(name))[1] = (
        SELECT af.folder_id::text
        FROM public.avatar_folders AS af
        WHERE af.user_id = (SELECT auth.uid())
      )
    )
  );

-- 5. 公開 RPC の戻り値に image_path を追加
DROP FUNCTION IF EXISTS public.get_shared_record(text, uuid);
CREATE FUNCTION public.get_shared_record(
  p_username text,
  p_record_id uuid
)
RETURNS TABLE (
  id uuid,
  pair_id uuid,
  date date,
  category text,
  name text,
  producer text,
  style text,
  sub_info text,
  place text,
  rating integer,
  flavor_metrics jsonb,
  comment text,
  visibility text,
  hide_place_when_shared boolean,
  image_path text,
  profile_username text,
  profile_display_name text,
  profile_bio text,
  profile_avatar_url text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    r.id, r.pair_id, r.date, r.category, r.name, r.producer, r.style,
    r.sub_info,
    CASE WHEN r.hide_place_when_shared THEN NULL ELSE r.place END AS place,
    r.rating, r.flavor_metrics, r.comment, r.visibility,
    r.hide_place_when_shared,
    r.image_path,
    p.username, p.display_name, p.bio, p.avatar_url
  FROM public.records AS r
  INNER JOIN public.profiles AS p ON p.id = r.user_id
  WHERE lower(p.username) = lower(p_username)
    AND r.id = p_record_id
    AND r.visibility IN ('unlisted', 'public');
$$;

DROP FUNCTION IF EXISTS public.get_shared_pair_records(text, uuid, uuid);
CREATE FUNCTION public.get_shared_pair_records(
  p_username text,
  p_pair_id uuid,
  p_exclude_id uuid
)
RETURNS TABLE (
  id uuid,
  pair_id uuid,
  date date,
  category text,
  name text,
  producer text,
  style text,
  sub_info text,
  place text,
  rating integer,
  flavor_metrics jsonb,
  comment text,
  visibility text,
  hide_place_when_shared boolean,
  image_path text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    r.id, r.pair_id, r.date, r.category, r.name, r.producer, r.style,
    r.sub_info,
    CASE WHEN r.hide_place_when_shared THEN NULL ELSE r.place END AS place,
    r.rating, r.flavor_metrics, r.comment, r.visibility,
    r.hide_place_when_shared,
    r.image_path
  FROM public.records AS r
  INNER JOIN public.profiles AS p ON p.id = r.user_id
  WHERE lower(p.username) = lower(p_username)
    AND r.pair_id = p_pair_id
    AND r.id <> p_exclude_id
    AND r.visibility IN ('unlisted', 'public');
$$;

DROP FUNCTION IF EXISTS public.get_public_profile_records(text, integer, integer);
CREATE FUNCTION public.get_public_profile_records(
  p_username text,
  p_limit integer DEFAULT 50,
  p_offset integer DEFAULT 0
)
RETURNS TABLE (
  id uuid,
  pair_id uuid,
  created_at timestamptz,
  date date,
  category text,
  name text,
  producer text,
  style text,
  sub_info text,
  place text,
  rating integer,
  flavor_metrics jsonb,
  comment text,
  visibility text,
  hide_place_when_shared boolean,
  image_path text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    r.id,
    r.pair_id,
    r.created_at,
    r.date,
    r.category,
    r.name,
    r.producer,
    r.style,
    r.sub_info,
    CASE WHEN r.hide_place_when_shared THEN NULL ELSE r.place END AS place,
    r.rating,
    r.flavor_metrics,
    r.comment,
    r.visibility,
    r.hide_place_when_shared,
    r.image_path
  FROM public.records AS r
  INNER JOIN public.profiles AS p ON p.id = r.user_id
  WHERE lower(p.username) = lower(p_username)
    AND r.visibility = 'public'
  ORDER BY r.date DESC, r.created_at DESC, r.id DESC
  LIMIT greatest(0, least(p_limit, 100))
  OFFSET greatest(0, p_offset);
$$;

REVOKE ALL ON FUNCTION public.get_shared_record(text, uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_shared_pair_records(text, uuid, uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_public_profile_records(text, integer, integer) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.get_shared_record(text, uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_shared_pair_records(text, uuid, uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_public_profile_records(text, integer, integer) TO anon, authenticated;
