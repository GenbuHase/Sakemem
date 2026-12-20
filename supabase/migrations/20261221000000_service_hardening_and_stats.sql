-- Sakemem: サービス堅牢化マイグレーション
-- 1. Storage profile-images の匿名列挙防止（公開 URL 直アクセスは public バケット仕様で維持）
-- 2. records テキスト長 CHECK 制約（既存データ安全のため NOT VALID）
-- 3. check_username_available での予約語除外
-- 4. 認証ユーザー本人の全件統計 RPC（get_own_record_stats）
-- 5. 退会用 RPC（delete_own_account）

-- 1. profile-images バケットの SELECT ポリシーを本人限定へ変更
-- public バケットのため /storage/v1/object/public/profile-images/... への直接取得は維持されるが、
-- Storage List API による全ユーザー UUID パスの列挙を防ぐ。
DROP POLICY IF EXISTS "profile_images_select_public" ON storage.objects;
DROP POLICY IF EXISTS "profile_images_select_own" ON storage.objects;

CREATE POLICY "profile_images_select_own"
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'profile-images'
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
  );

-- 2. records の各テキスト長 CHECK 制約（NOT VALID・冪等）
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'records_name_max_length'
      AND conrelid = 'public.records'::regclass
  ) THEN
    ALTER TABLE public.records
      ADD CONSTRAINT records_name_max_length
      CHECK (char_length(name) <= 120) NOT VALID;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'records_producer_max_length'
      AND conrelid = 'public.records'::regclass
  ) THEN
    ALTER TABLE public.records
      ADD CONSTRAINT records_producer_max_length
      CHECK (producer IS NULL OR char_length(producer) <= 120) NOT VALID;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'records_sub_info_max_length'
      AND conrelid = 'public.records'::regclass
  ) THEN
    ALTER TABLE public.records
      ADD CONSTRAINT records_sub_info_max_length
      CHECK (sub_info IS NULL OR char_length(sub_info) <= 200) NOT VALID;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'records_place_max_length'
      AND conrelid = 'public.records'::regclass
  ) THEN
    ALTER TABLE public.records
      ADD CONSTRAINT records_place_max_length
      CHECK (place IS NULL OR char_length(place) <= 120) NOT VALID;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'records_comment_max_length'
      AND conrelid = 'public.records'::regclass
  ) THEN
    ALTER TABLE public.records
      ADD CONSTRAINT records_comment_max_length
      CHECK (comment IS NULL OR char_length(comment) <= 2000) NOT VALID;
  END IF;
END;
$$;

-- 3. check_username_available に予約語チェックを追加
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
  v_normalized text := lower(btrim(p_username));
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION '認証が必要です。' USING ERRCODE = '42501';
  END IF;

  IF v_normalized = ANY (ARRAY[
    'admin', 'administrator', 'official', 'support', 'help', 'contact',
    'sakemem', 'api', 'auth', 'login', 'logout', 'signup', 'signin',
    'register', 'records', 'record', 'settings', 'setting', 'onboarding',
    'changelog', 'profile', 'profiles', 'privacy', 'terms', 'about',
    'legal', 'forgot-password', 'reset-password', 'account', 'static',
    'assets', 'icons', 'serwist', 'sitemap', 'robots', 'root', 'system',
    'staff', 'security', 'status', 'info', 'null', 'undefined'
  ]) THEN
    RETURN false;
  END IF;

  RETURN NOT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE lower(username) = v_normalized
      AND id <> v_user_id
  );
END;
$$;

REVOKE ALL ON FUNCTION public.check_username_available(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.check_username_available(text) TO authenticated;

-- 4. 認証ユーザー本人の全件統計 RPC（SECURITY INVOKER で RLS 境界を維持）
CREATE OR REPLACE FUNCTION public.get_own_record_stats()
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  WITH own_records AS (
    SELECT category, pair_id, rating
    FROM public.records
    WHERE user_id = (SELECT auth.uid())
  ),
  category_agg AS (
    SELECT
      category,
      count(*)::int AS count,
      CASE
        WHEN count(rating) = 0 THEN NULL
        ELSE round(avg(rating)::numeric, 1)::double precision
      END AS "avgRating"
    FROM own_records
    GROUP BY category
    ORDER BY count(*) DESC, category ASC
  )
  SELECT jsonb_build_object(
    'total', COALESCE((SELECT count(*)::int FROM own_records), 0),
    'drinkCount', COALESCE((SELECT count(*)::int FROM own_records WHERE category <> 'food'), 0),
    'foodCount', COALESCE((SELECT count(*)::int FROM own_records WHERE category = 'food'), 0),
    'pairedSessionCount', COALESCE((SELECT count(DISTINCT pair_id)::int FROM own_records WHERE pair_id IS NOT NULL), 0),
    'categoryStats', COALESCE((SELECT jsonb_agg(jsonb_build_object(
      'category', category,
      'count', count,
      'avgRating', "avgRating"
    )) FROM category_agg), '[]'::jsonb)
  );
$$;

REVOKE ALL ON FUNCTION public.get_own_record_stats() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_own_record_stats() TO authenticated;

-- 5. 退会用 RPC（本人の auth.users 行を削除し、profiles / records を ON DELETE CASCADE で削除）
CREATE OR REPLACE FUNCTION public.delete_own_account()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_user_id uuid := auth.uid();
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION '認証が必要です。' USING ERRCODE = '42501';
  END IF;

  DELETE FROM auth.users
  WHERE id = v_user_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'ユーザーが見つかりません。' USING ERRCODE = 'P0002';
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.delete_own_account() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.delete_own_account() TO authenticated;
