/** 認証ユーザー本人のプロフィール CRUD（RLS 経由）。公開閲覧は lib/sharing/fetch-shared.ts を使う。 */
import type { AppSupabaseClient } from "@/lib/supabase/database.types";
import type {
  CreateProfileInput,
  Profile,
  UpdateProfileInput,
} from "./types";

const PROFILES_TABLE = "profiles";

export async function fetchProfileByUserId(
  supabase: AppSupabaseClient,
  userId: string,
): Promise<Profile | null> {
  const { data, error } = await supabase
    .from(PROFILES_TABLE)
    .select("*")
    .eq("id", userId)
    .maybeSingle();

  if (error) {
    throw new Error("プロフィールの取得に失敗しました。");
  }

  return data ?? null;
}

export async function insertProfile(
  supabase: AppSupabaseClient,
  userId: string,
  input: CreateProfileInput,
): Promise<Profile> {
  const { data, error } = await supabase
    .from(PROFILES_TABLE)
    .insert({
      id: userId,
      username: input.username,
      display_name: input.display_name,
      bio: input.bio ?? null,
      avatar_url: input.avatar_url ?? null,
    })
    .select("*")
    .single();

  if (error) {
    if (error.code === "23505") {
      throw new Error("このユーザー名は使用されています。");
    }
    throw new Error("プロフィールの作成に失敗しました。");
  }

  return data;
}

export async function updateProfileByUserId(
  supabase: AppSupabaseClient,
  userId: string,
  patch: UpdateProfileInput,
): Promise<Profile> {
  const { data, error } = await supabase
    .from(PROFILES_TABLE)
    .update({
      ...patch,
      updated_at: new Date().toISOString(),
    })
    .eq("id", userId)
    .select("*")
    .single();

  if (error) {
    if (error.code === "23505") {
      throw new Error("このユーザー名は使用されています。");
    }
    throw new Error("プロフィールの更新に失敗しました。");
  }

  return data;
}

export async function isUsernameAvailable(
  supabase: AppSupabaseClient,
  username: string,
): Promise<boolean> {
  const { data, error } = await supabase.rpc("check_username_available", {
    p_username: username,
  });

  if (error) {
    throw new Error("ユーザー名の確認に失敗しました。");
  }

  return Boolean(data);
}
