-- Sakemem: セキュリティ強化（profiles RLS 本人限定 / auth.users.id 非露出 / check_username_available 認証限定）
-- および整合性・パフォーマンス改善（重複インデックス削除 / タイブレーカー追加 / CHECK 制約 / ペア操作 RPC 化）

-- 1. profiles の直接 SELECT RLS を本人限定へ変更（公開参照は get_public_profile RPC に統一）
DROP POLICY IF EXISTS "profiles_select_public" ON public.profiles;
DROP POLICY IF EXISTS "profiles_select_own" ON public.profiles;

CREATE POLICY "profiles_select_own"
  ON public.profiles
  FOR SELECT
  TO authenticated
  USING ((SELECT auth.uid()) = id);

-- 2. get_public_profile から auth.users.id（p.id）を除外
DROP FUNCTION IF EXISTS public.get_public_profile(text);

CREATE FUNCTION public.get_public_profile(
  p_username text
)
RETURNS TABLE (
  username text,
  display_name text,
  bio text,
  avatar_url text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT p.username, p.display_name, p.bio, p.avatar_url
  FROM public.profiles AS p
  WHERE lower(p.username) = lower(p_username);
$$;

REVOKE ALL ON FUNCTION public.get_public_profile(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_profile(text) TO anon, authenticated;

-- 3. check_username_available を authenticated 専用化し、auth.uid() を内部参照
DROP FUNCTION IF EXISTS public.check_username_available(text, uuid);

CREATE OR REPLACE FUNCTION public.check_username_available(
  p_username text
)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION '認証が必要です。' USING ERRCODE = '42501';
  END IF;

  RETURN NOT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE lower(username) = lower(p_username)
      AND id <> v_user_id
  );
END;
$$;

REVOKE ALL ON FUNCTION public.check_username_available(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.check_username_available(text) TO authenticated;

-- 4. 重複インデックス削除と get_public_profile_records の安定ソート（r.id DESC 追加）
DROP INDEX IF EXISTS public.records_user_id_date_idx;

CREATE OR REPLACE FUNCTION public.get_public_profile_records(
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
  hide_place_when_shared boolean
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
    r.hide_place_when_shared
  FROM public.records AS r
  INNER JOIN public.profiles AS p ON p.id = r.user_id
  WHERE lower(p.username) = lower(p_username)
    AND r.visibility = 'public'
  ORDER BY r.date DESC, r.created_at DESC, r.id DESC
  LIMIT greatest(0, least(p_limit, 100))
  OFFSET greatest(0, p_offset);
$$;

REVOKE ALL ON FUNCTION public.get_public_profile_records(text, integer, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_profile_records(text, integer, integer) TO anon, authenticated;

-- 5. CHECK 制約（既存データ安全のため NOT VALID で追加し、存在確認で冪等化）
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'records_name_not_empty'
      AND conrelid = 'public.records'::regclass
  ) THEN
    ALTER TABLE public.records
      ADD CONSTRAINT records_name_not_empty
      CHECK (char_length(btrim(name)) > 0) NOT VALID;
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'records_flavor_metrics_is_object'
      AND conrelid = 'public.records'::regclass
  ) THEN
    ALTER TABLE public.records
      ADD CONSTRAINT records_flavor_metrics_is_object
      CHECK (flavor_metrics IS NULL OR jsonb_typeof(flavor_metrics) = 'object') NOT VALID;
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'profiles_display_name_length'
      AND conrelid = 'public.profiles'::regclass
  ) THEN
    ALTER TABLE public.profiles
      ADD CONSTRAINT profiles_display_name_length
      CHECK (char_length(btrim(display_name)) BETWEEN 1 AND 50) NOT VALID;
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'profiles_bio_length'
      AND conrelid = 'public.profiles'::regclass
  ) THEN
    ALTER TABLE public.profiles
      ADD CONSTRAINT profiles_bio_length
      CHECK (bio IS NULL OR char_length(bio) <= 200) NOT VALID;
  END IF;
END;
$$;

-- 6. ペア操作の単一トランザクション RPC（SECURITY INVOKER で RLS 境界を維持）
CREATE OR REPLACE FUNCTION public.link_record_pair(
  p_record_id uuid,
  p_partner_id uuid
)
RETURNS SETOF public.records
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_record public.records%ROWTYPE;
  v_partner public.records%ROWTYPE;
  v_target_pair_id uuid;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION '認証が必要です。' USING ERRCODE = '42501';
  END IF;

  -- デッドロック防止のため id 昇順で行ロックを取得
  PERFORM 1
  FROM public.records
  WHERE user_id = v_user_id
    AND id IN (p_record_id, p_partner_id)
  ORDER BY id
  FOR UPDATE;

  SELECT *
  INTO v_record
  FROM public.records
  WHERE user_id = v_user_id
    AND id = p_record_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION '記録が見つかりません。' USING ERRCODE = 'P0002';
  END IF;

  SELECT *
  INTO v_partner
  FROM public.records
  WHERE user_id = v_user_id
    AND id = p_partner_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'ペアにする記録が見つかりません。' USING ERRCODE = 'P0002';
  END IF;

  IF (v_record.category = 'food') = (v_partner.category = 'food') THEN
    RAISE EXCEPTION 'お酒とおつまみのみペアにできます。' USING ERRCODE = 'P0001';
  END IF;

  IF v_record.pair_id IS NOT NULL AND v_record.pair_id = v_partner.pair_id THEN
    RETURN QUERY
      SELECT *
      FROM public.records
      WHERE user_id = v_user_id
        AND pair_id = v_record.pair_id
      ORDER BY date DESC, created_at DESC, id DESC;
    RETURN;
  END IF;

  IF v_record.pair_id IS NOT NULL AND v_partner.pair_id IS NOT NULL THEN
    v_target_pair_id := v_record.pair_id;
    UPDATE public.records
    SET pair_id = v_target_pair_id
    WHERE user_id = v_user_id
      AND pair_id = v_partner.pair_id;
  ELSE
    v_target_pair_id := COALESCE(v_record.pair_id, v_partner.pair_id, gen_random_uuid());
    UPDATE public.records
    SET pair_id = v_target_pair_id
    WHERE user_id = v_user_id
      AND id IN (p_record_id, p_partner_id);
  END IF;

  RETURN QUERY
    SELECT *
    FROM public.records
    WHERE user_id = v_user_id
      AND pair_id = v_target_pair_id
    ORDER BY date DESC, created_at DESC, id DESC;
END;
$$;

CREATE OR REPLACE FUNCTION public.unlink_record_pair(
  p_record_id uuid
)
RETURNS SETOF public.records
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_record public.records%ROWTYPE;
  v_pair_id uuid;
  v_affected_ids uuid[];
  v_has_drink boolean;
  v_has_food boolean;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION '認証が必要です。' USING ERRCODE = '42501';
  END IF;

  SELECT *
  INTO v_record
  FROM public.records
  WHERE user_id = v_user_id
    AND id = p_record_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION '記録が見つかりません。' USING ERRCODE = 'P0002';
  END IF;

  IF v_record.pair_id IS NULL THEN
    RAISE EXCEPTION 'この記録はペアリングされていません。' USING ERRCODE = 'P0001';
  END IF;

  v_pair_id := v_record.pair_id;

  SELECT COALESCE(array_agg(r.id ORDER BY r.id), ARRAY[]::uuid[])
  INTO v_affected_ids
  FROM (
    SELECT id
    FROM public.records
    WHERE user_id = v_user_id
      AND pair_id = v_pair_id
    ORDER BY id
    FOR UPDATE
  ) AS r;

  UPDATE public.records
  SET pair_id = NULL
  WHERE user_id = v_user_id
    AND id = p_record_id;

  SELECT
    COALESCE(bool_or(category <> 'food'), false),
    COALESCE(bool_or(category = 'food'), false)
  INTO v_has_drink, v_has_food
  FROM public.records
  WHERE user_id = v_user_id
    AND pair_id = v_pair_id;

  IF NOT (v_has_drink AND v_has_food) THEN
    UPDATE public.records
    SET pair_id = NULL
    WHERE user_id = v_user_id
      AND pair_id = v_pair_id;
  END IF;

  RETURN QUERY
    SELECT *
    FROM public.records
    WHERE user_id = v_user_id
      AND id = ANY(v_affected_ids)
    ORDER BY date DESC, created_at DESC, id DESC;
END;
$$;

CREATE OR REPLACE FUNCTION public.delete_record_with_pair_cleanup(
  p_record_id uuid
)
RETURNS SETOF public.records
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_record public.records%ROWTYPE;
  v_pair_id uuid;
  v_remaining_ids uuid[] := ARRAY[]::uuid[];
  v_has_drink boolean;
  v_has_food boolean;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION '認証が必要です。' USING ERRCODE = '42501';
  END IF;

  SELECT *
  INTO v_record
  FROM public.records
  WHERE user_id = v_user_id
    AND id = p_record_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION '記録が見つかりません。' USING ERRCODE = 'P0002';
  END IF;

  v_pair_id := v_record.pair_id;

  IF v_pair_id IS NOT NULL THEN
    SELECT COALESCE(array_agg(r.id ORDER BY r.id), ARRAY[]::uuid[])
    INTO v_remaining_ids
    FROM (
      SELECT id
      FROM public.records
      WHERE user_id = v_user_id
        AND pair_id = v_pair_id
        AND id <> p_record_id
      ORDER BY id
      FOR UPDATE
    ) AS r;
  END IF;

  DELETE FROM public.records
  WHERE user_id = v_user_id
    AND id = p_record_id;

  IF v_pair_id IS NOT NULL AND array_length(v_remaining_ids, 1) > 0 THEN
    SELECT
      COALESCE(bool_or(category <> 'food'), false),
      COALESCE(bool_or(category = 'food'), false)
    INTO v_has_drink, v_has_food
    FROM public.records
    WHERE user_id = v_user_id
      AND pair_id = v_pair_id;

    IF NOT (v_has_drink AND v_has_food) THEN
      UPDATE public.records
      SET pair_id = NULL
      WHERE user_id = v_user_id
        AND pair_id = v_pair_id;
    END IF;
  END IF;

  IF array_length(v_remaining_ids, 1) IS NULL THEN
    RETURN;
  END IF;

  RETURN QUERY
    SELECT *
    FROM public.records
    WHERE user_id = v_user_id
      AND id = ANY(v_remaining_ids)
    ORDER BY date DESC, created_at DESC, id DESC;
END;
$$;

REVOKE ALL ON FUNCTION public.link_record_pair(uuid, uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.unlink_record_pair(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.delete_record_with_pair_cleanup(uuid) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.link_record_pair(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.unlink_record_pair(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.delete_record_with_pair_cleanup(uuid) TO authenticated;
