import { getCategoryLabel } from "@/lib/constants/categories";
import type { AppSupabaseClient } from "@/lib/supabase/database.types";
import type {
  FlavorMetrics,
  RecordCategory,
  RecordVisibility,
  SakememRecord,
} from "@/lib/types/record";
import type { RecordAnalysis } from "./analyze-records";
import { compareRecordsDesc } from "./client-cache";
import type { RecordFilters } from "./filter-records";

export type RecordWritePayload = {
  date: string;
  category: RecordCategory;
  name: string;
  producer: string | null;
  style: string | null;
  sub_info: string | null;
  place: string | null;
  rating: number | null;
  flavor_metrics: FlavorMetrics;
  comment: string | null;
  visibility: RecordVisibility;
  hide_place_when_shared: boolean;
};

export type RecordInsert = RecordWritePayload & {
  user_id: string;
  pair_id: string | null;
};

const RECORDS_TABLE = "records";
export const RECORDS_PAGE_SIZE = 50;

export type RecordsCursor = Pick<
  SakememRecord,
  "date" | "created_at" | "id"
>;

export type RecordsPage = {
  records: SakememRecord[];
  nextCursor: RecordsCursor | null;
  hasMore: boolean;
};

function toPairRpcError(
  error: { code?: string; message?: string },
  fallback: string,
): Error {
  if (
    (error.code === "P0001" || error.code === "P0002") &&
    error.message
  ) {
    return new Error(error.message);
  }
  return new Error(fallback);
}

export function getRecordsCursor(
  record: SakememRecord,
): RecordsCursor {
  return {
    date: record.date,
    created_at: record.created_at,
    id: record.id,
  };
}

export async function fetchRecordsPage(
  supabase: AppSupabaseClient,
  {
    cursor,
    limit = RECORDS_PAGE_SIZE,
  }: {
    cursor?: RecordsCursor | null;
    limit?: number;
  } = {},
): Promise<RecordsPage> {
  const pageSize = Math.max(1, Math.min(limit, RECORDS_PAGE_SIZE));
  let query = supabase
    .from(RECORDS_TABLE)
    .select("*")
    .order("date", { ascending: false })
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(pageSize + 1);

  if (cursor) {
    query = query.or(
      [
        `date.lt.${cursor.date}`,
        `and(date.eq.${cursor.date},created_at.lt.${cursor.created_at})`,
        `and(date.eq.${cursor.date},created_at.eq.${cursor.created_at},id.lt.${cursor.id})`,
      ].join(","),
    );
  }

  const { data, error } = await query;
  if (error) {
    throw new Error("記録の取得に失敗しました。");
  }

  const page = data ?? [];
  const baseRecords = page.slice(0, pageSize);
  const pairIds = [
    ...new Set(
      baseRecords
        .map((record) => record.pair_id)
        .filter((pairId): pairId is string => pairId !== null),
    ),
  ];

  const pairedRecords =
    pairIds.length === 0
      ? []
      : await fetchRecordsByPairIds(supabase, pairIds);

  return {
    records: mergeRecords(baseRecords, pairedRecords),
    nextCursor:
      page.length > pageSize ? getRecordsCursor(baseRecords.at(-1)!) : null,
    hasMore: page.length > pageSize,
  };
}

export async function fetchRecordById(
  supabase: AppSupabaseClient,
  id: string,
): Promise<SakememRecord | null> {
  const { data, error } = await supabase
    .from(RECORDS_TABLE)
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (error) {
    throw new Error("記録の取得に失敗しました。");
  }

  return data ?? null;
}

export async function fetchRecordsByPairId(
  supabase: AppSupabaseClient,
  pairId: string,
): Promise<SakememRecord[]> {
  const { data, error } = await supabase
    .from(RECORDS_TABLE)
    .select("*")
    .eq("pair_id", pairId);

  if (error) {
    throw new Error("ペア情報の取得に失敗しました。");
  }

  return data ?? [];
}

export async function fetchRecordsByPairIds(
  supabase: AppSupabaseClient,
  pairIds: string[],
): Promise<SakememRecord[]> {
  if (pairIds.length === 0) {
    return [];
  }

  const { data, error } = await supabase
    .from(RECORDS_TABLE)
    .select("*")
    .in("pair_id", pairIds);

  if (error) {
    throw new Error("ペア情報の取得に失敗しました。");
  }

  return data ?? [];
}

export async function fetchUnpairedOppositeRecords(
  supabase: AppSupabaseClient,
  category: RecordCategory,
  limit = 100,
): Promise<SakememRecord[]> {
  const query = supabase
    .from(RECORDS_TABLE)
    .select("*")
    .is("pair_id", null)
    .order("date", { ascending: false })
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(Math.max(1, Math.min(limit, 100)));
  const { data, error } = await (category === "food"
    ? query.neq("category", "food")
    : query.eq("category", "food"));

  if (error) {
    throw new Error("ペア候補の取得に失敗しました。");
  }

  return data ?? [];
}

function mergeRecords(
  ...recordGroups: SakememRecord[][]
): SakememRecord[] {
  const byId = new Map<string, SakememRecord>();
  recordGroups.flat().forEach((record) => byId.set(record.id, record));
  return Array.from(byId.values()).toSorted(compareRecordsDesc);
}

export async function insertRecords(
  supabase: AppSupabaseClient,
  records: RecordInsert[],
): Promise<SakememRecord[]> {
  const { data, error } = await supabase
    .from(RECORDS_TABLE)
    .insert(records)
    .select("*");

  if (error) {
    throw new Error("記録の保存に失敗しました。");
  }

  return data ?? [];
}

export async function updateRecordById(
  supabase: AppSupabaseClient,
  id: string,
  patch: RecordWritePayload,
): Promise<SakememRecord> {
  const { data, error } = await supabase
    .from(RECORDS_TABLE)
    .update(patch)
    .eq("id", id)
    .select("*")
    .single();

  if (error) {
    throw new Error("記録の更新に失敗しました。");
  }

  return data;
}

export async function linkRecordPairRpc(
  supabase: AppSupabaseClient,
  recordId: string,
  partnerId: string,
): Promise<SakememRecord[]> {
  const { data, error } = await supabase.rpc("link_record_pair", {
    p_record_id: recordId,
    p_partner_id: partnerId,
  });

  if (error) {
    throw toPairRpcError(error, "ペアの設定に失敗しました。");
  }

  return data ?? [];
}

export async function unlinkRecordPairRpc(
  supabase: AppSupabaseClient,
  recordId: string,
): Promise<SakememRecord[]> {
  const { data, error } = await supabase.rpc("unlink_record_pair", {
    p_record_id: recordId,
  });

  if (error) {
    throw toPairRpcError(error, "ペアの解除に失敗しました。");
  }

  return data ?? [];
}

export async function deleteRecordWithPairCleanupRpc(
  supabase: AppSupabaseClient,
  recordId: string,
): Promise<SakememRecord[]> {
  const { data, error } = await supabase.rpc(
    "delete_record_with_pair_cleanup",
    {
      p_record_id: recordId,
    },
  );

  if (error) {
    throw toPairRpcError(error, "記録の削除に失敗しました。");
  }

  return data ?? [];
}

/**
 * 全期間の統計を RPC で取得する。
 * マイグレーション未適用などで RPC が呼べない場合は null を返し、呼び出し側でフォールバックする。
 */
export async function fetchOwnRecordStats(
  supabase: AppSupabaseClient,
): Promise<RecordAnalysis | null> {
  const { data, error } = await supabase.rpc("get_own_record_stats");
  if (error || !data) {
    return null;
  }

  return {
    total: Number(data.total ?? 0),
    drinkCount: Number(data.drinkCount ?? 0),
    foodCount: Number(data.foodCount ?? 0),
    pairedSessionCount: Number(data.pairedSessionCount ?? 0),
    categoryStats: (data.categoryStats ?? []).map((item) => ({
      category: item.category,
      label: getCategoryLabel(item.category),
      count: Number(item.count ?? 0),
      avgRating: item.avgRating === null ? null : Number(item.avgRating),
    })),
  };
}

export type ServerSearchResult = {
  records: SakememRecord[];
  totalCount: number;
};

/**
 * 全記録を対象にサーバー側 RPC でフィルタ検索する。
 * マイグレーション未適用などで RPC が呼べない場合は null を返す。
 */
export async function searchOwnRecords(
  supabase: AppSupabaseClient,
  filters: RecordFilters,
  limit = 100,
): Promise<ServerSearchResult | null> {
  const args = {
    p_query: filters.query?.trim() || null,
    p_kind: filters.kind ?? "all",
    p_category: filters.category ?? null,
  };

  const [recordsResult, countResult] = await Promise.all([
    supabase.rpc("search_own_records", {
      ...args,
      p_limit: limit,
      p_offset: 0,
    }),
    supabase.rpc("search_own_records_count", args),
  ]);

  if (recordsResult.error || countResult.error) {
    return null;
  }

  return {
    records: recordsResult.data ?? [],
    totalCount: Number(countResult.data ?? recordsResult.data?.length ?? 0),
  };
}
