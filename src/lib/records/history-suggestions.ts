import type { RecordCategory, SakememRecord } from "@/lib/types/record";

const MAX_SUGGESTIONS = 30;

function pushUnique(target: string[], seen: Set<string>, raw: string | null) {
  if (!raw) return;
  const value = raw.trim();
  if (!value || target.length >= MAX_SUGGESTIONS) return;
  const key = value.toLowerCase();
  if (seen.has(key)) return;
  seen.add(key);
  target.push(value);
}

export type RecordHistorySuggestions = {
  places: string[];
  names: string[];
  producers: string[];
};

/**
 * 読み込み済み記録から場所・名前・製造元の入力候補を新しい順・重複排除で抽出する。
 */
export function buildHistorySuggestions(
  records: readonly SakememRecord[],
  category?: RecordCategory,
): RecordHistorySuggestions {
  const places: string[] = [];
  const placeSeen = new Set<string>();
  const names: string[] = [];
  const nameSeen = new Set<string>();
  const producers: string[] = [];
  const producerSeen = new Set<string>();

  for (const record of records) {
    pushUnique(places, placeSeen, record.place);
    if (!category || record.category === category) {
      pushUnique(names, nameSeen, record.name);
      pushUnique(producers, producerSeen, record.producer);
    }
  }

  return { places, names, producers };
}
