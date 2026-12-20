import type { FlavorMetrics, RecordCategory, RecordVisibility } from "@/lib/types/record";

export type RecordDraftItem = {
  name: string;
  producer?: string;
  style?: string;
  sub_info?: string;
  rating?: number | null;
  flavor_metrics?: FlavorMetrics;
  comment?: string;
};

export type RecordDraft = {
  savedAt: string;
  date: string;
  place: string;
  category: RecordCategory;
  visibility: RecordVisibility;
  hidePlaceWhenShared: boolean;
  includePairFood: boolean;
  main: RecordDraftItem;
  pairFoods: RecordDraftItem[];
};

const STORAGE_PREFIX = "sakemem:record-draft:";

function getStorageKey(userId: string): string {
  return `${STORAGE_PREFIX}${userId}`;
}

export function hasDraftContent(draft: RecordDraft): boolean {
  if (draft.place.trim() || draft.main.name.trim() || draft.main.comment?.trim()) {
    return true;
  }
  return draft.pairFoods.some(
    (food) => Boolean(food.name.trim() || food.comment?.trim()),
  );
}

export function loadRecordDraft(userId: string): RecordDraft | null {
  if (typeof window === "undefined" || !userId) {
    return null;
  }

  try {
    const raw = localStorage.getItem(getStorageKey(userId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<RecordDraft>;
    if (!parsed || typeof parsed !== "object" || !parsed.main || !parsed.category) {
      return null;
    }
    const draft = parsed as RecordDraft;
    return hasDraftContent(draft) ? draft : null;
  } catch {
    return null;
  }
}

export function saveRecordDraft(userId: string, draft: RecordDraft): void {
  if (typeof window === "undefined" || !userId) {
    return;
  }

  try {
    if (!hasDraftContent(draft)) {
      localStorage.removeItem(getStorageKey(userId));
      return;
    }
    localStorage.setItem(getStorageKey(userId), JSON.stringify(draft));
  } catch {
    // プライベートブラウズや容量超過時は無視する
  }
}

export function clearRecordDraft(userId: string): void {
  if (typeof window === "undefined" || !userId) {
    return;
  }

  try {
    localStorage.removeItem(getStorageKey(userId));
  } catch {
    // 無視する
  }
}

function readRating(formData: FormData, key: string): number | null {
  const raw = formData.get(key);
  if (raw === null || raw === "") return null;
  const num = Number(raw);
  return Number.isInteger(num) && num >= 1 && num <= 5 ? num : null;
}

function readFlavorMetrics(formData: FormData, prefix: string): FlavorMetrics {
  const metrics: FlavorMetrics = {};
  const matchPrefix = `${prefix}_flavor_`;
  for (const [key, value] of formData.entries()) {
    if (!key.startsWith(matchPrefix) || value === "") continue;
    const num = Number(value);
    if (Number.isInteger(num) && num >= 1 && num <= 5) {
      metrics[key.slice(matchPrefix.length)] = num;
    }
  }
  return metrics;
}

export function extractRecordDraftFromFormData(
  formData: FormData,
  category: RecordCategory,
  includePairFood: boolean,
  pairFoodCount: number,
): RecordDraft {
  const visibilityRaw = String(formData.get("visibility") ?? "private");
  const visibility: RecordVisibility =
    visibilityRaw === "public" || visibilityRaw === "unlisted"
      ? visibilityRaw
      : "private";

  const pairFoods: RecordDraftItem[] = [];
  if (includePairFood) {
    for (let i = 0; i < pairFoodCount; i += 1) {
      const prefix = `pair_${i}`;
      pairFoods.push({
        name: String(formData.get(`${prefix}_name`) ?? ""),
        sub_info: String(formData.get(`${prefix}_sub_info`) ?? ""),
        rating: readRating(formData, `${prefix}_rating`),
        flavor_metrics: readFlavorMetrics(formData, prefix),
        comment: String(formData.get(`${prefix}_comment`) ?? ""),
      });
    }
  }

  return {
    savedAt: new Date().toISOString(),
    date: String(formData.get("date") ?? ""),
    place: String(formData.get("place") ?? ""),
    category,
    visibility,
    hidePlaceWhenShared: formData.get("hide_place_when_shared") === "on",
    includePairFood,
    main: {
      name: String(formData.get("record_name") ?? ""),
      producer: String(formData.get("record_producer") ?? ""),
      style: String(formData.get("record_style") ?? ""),
      sub_info: String(formData.get("record_sub_info") ?? ""),
      rating: readRating(formData, "record_rating"),
      flavor_metrics: readFlavorMetrics(formData, "record"),
      comment: String(formData.get("record_comment") ?? ""),
    },
    pairFoods,
  };
}
