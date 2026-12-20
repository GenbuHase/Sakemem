/** 公開データ取得の唯一の RPC ラッパー（SECURITY DEFINER 経由）。 */
import type { PublicProfile } from "@/lib/profiles/types";
import type { AppSupabaseClient } from "@/lib/supabase/database.types";
import type { SakememRecord } from "@/lib/types/record";
import {
  maskRecordPlace,
  sharedRecordToSakememRecord,
  type SharedRecord,
} from "./mask-record";

export const PUBLIC_PROFILE_RECORDS_PAGE_SIZE = 50;

export async function fetchSharedRecord(
  supabase: AppSupabaseClient,
  username: string,
  recordId: string,
): Promise<SharedRecord | null> {
  const { data, error } = await supabase.rpc("get_shared_record", {
    p_username: username,
    p_record_id: recordId,
  });

  if (error) {
    throw new Error("共有記録の取得に失敗しました。");
  }

  const row = data?.[0];
  return row ? maskRecordPlace(row) : null;
}

export async function fetchSharedPairRecords(
  supabase: AppSupabaseClient,
  username: string,
  pairId: string,
  excludeId: string,
): Promise<SakememRecord[]> {
  const { data, error } = await supabase.rpc("get_shared_pair_records", {
    p_username: username,
    p_pair_id: pairId,
    p_exclude_id: excludeId,
  });

  if (error) {
    throw new Error("ペア記録の取得に失敗しました。");
  }

  return (data ?? []).map((row) =>
    sharedRecordToSakememRecord({
      ...maskRecordPlace(row),
      profile_username: username,
      profile_display_name: "",
      profile_bio: null,
      profile_avatar_url: null,
    }),
  );
}

export async function fetchPublicProfile(
  supabase: AppSupabaseClient,
  username: string,
): Promise<PublicProfile | null> {
  const { data, error } = await supabase.rpc("get_public_profile", {
    p_username: username,
  });

  if (error) {
    throw new Error("公開プロフィールの取得に失敗しました。");
  }

  return data?.[0] ?? null;
}

export async function fetchPublicProfileRecords(
  supabase: AppSupabaseClient,
  username: string,
  {
    limit = PUBLIC_PROFILE_RECORDS_PAGE_SIZE,
    offset = 0,
  }: {
    limit?: number;
    offset?: number;
  } = {},
): Promise<SakememRecord[]> {
  const { data, error } = await supabase.rpc("get_public_profile_records", {
    p_username: username,
    p_limit: limit,
    p_offset: Math.max(0, offset),
  });

  if (error) {
    throw new Error("公開記録の取得に失敗しました。");
  }

  return (data ?? []).map((record) => ({
    ...maskRecordPlace(record),
    user_id: "public",
  }));
}

export async function fetchPublicProfileRecordCount(
  supabase: AppSupabaseClient,
  username: string,
): Promise<number> {
  const { data, error } = await supabase.rpc("get_public_profile_records_count", {
    p_username: username,
  });

  if (error) {
    throw new Error("公開記録数の取得に失敗しました。");
  }

  return Number(data ?? 0);
}
