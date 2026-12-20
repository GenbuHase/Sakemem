import type { SakememRecord } from "@/lib/types/record";

const STORAGE_PREFIX = "sakemem:records-snapshot:";
const MAX_SNAPSHOT_RECORDS = 100;

export type RecordsSnapshot = {
  savedAt: string;
  records: SakememRecord[];
};

function getStorageKey(userId: string): string {
  return `${STORAGE_PREFIX}${userId}`;
}

export function saveRecordsSnapshot(
  userId: string,
  records: SakememRecord[],
): void {
  if (typeof window === "undefined" || !userId) {
    return;
  }

  try {
    const payload: RecordsSnapshot = {
      savedAt: new Date().toISOString(),
      records: records.slice(0, MAX_SNAPSHOT_RECORDS),
    };
    localStorage.setItem(getStorageKey(userId), JSON.stringify(payload));
  } catch {
    // プライベートブラウズや容量超過時は保存をスキップする
  }
}

export function loadRecordsSnapshot(userId: string): RecordsSnapshot | null {
  if (typeof window === "undefined" || !userId) {
    return null;
  }

  try {
    const raw = localStorage.getItem(getStorageKey(userId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<RecordsSnapshot>;
    if (
      !parsed ||
      typeof parsed !== "object" ||
      typeof parsed.savedAt !== "string" ||
      !Array.isArray(parsed.records)
    ) {
      return null;
    }
    return {
      savedAt: parsed.savedAt,
      records: parsed.records as SakememRecord[],
    };
  } catch {
    return null;
  }
}

export function clearRecordsSnapshot(userId: string | undefined): void {
  if (typeof window === "undefined" || !userId) {
    return;
  }

  try {
    localStorage.removeItem(getStorageKey(userId));
  } catch {
    // 無視する
  }
}
