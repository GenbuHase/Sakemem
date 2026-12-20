import { isFoodCategory } from "@/lib/constants/categories";
import type { SakememRecord } from "@/lib/types/record";
import { compareRecordsDesc } from "./client-cache";

export type TimelineEntry =
  | {
      kind: "single";
      id: string;
      date: string;
      createdAt: string;
      record: SakememRecord;
    }
  | {
      kind: "paired";
      id: string;
      pairId: string;
      date: string;
      createdAt: string;
      drinks: SakememRecord[];
      foods: SakememRecord[];
    };

export function groupRecordsForTimeline(
  records: SakememRecord[],
): TimelineEntry[] {
  const paired = new Map<string, SakememRecord[]>();
  const singles: SakememRecord[] = [];

  for (const record of records) {
    if (record.pair_id) {
      const group = paired.get(record.pair_id) ?? [];
      group.push(record);
      paired.set(record.pair_id, group);
    } else {
      singles.push(record);
    }
  }

  const entries: TimelineEntry[] = [];

  for (const [pairId, group] of paired) {
    const drinks = group.filter((record) => !isFoodCategory(record.category));
    const foods = group.filter((record) => isFoodCategory(record.category));

    // フィルタや非公開設定で片側のみ残った場合は、壊れたペア枠にせず単体カードとして扱う
    if (drinks.length === 0 || foods.length === 0) {
      singles.push(...group);
      continue;
    }

    const latest = group.reduce((current, record) =>
      compareRecordsDesc(record, current) < 0 ? record : current,
    );

    entries.push({
      kind: "paired",
      id: pairId,
      pairId,
      date: latest.date,
      createdAt: latest.created_at,
      drinks,
      foods,
    });
  }

  for (const record of singles) {
    entries.push({
      kind: "single",
      id: record.id,
      date: record.date,
      createdAt: record.created_at,
      record,
    });
  }

  return entries.sort((a, b) =>
    compareRecordsDesc(
      { date: a.date, created_at: a.createdAt, id: a.id },
      { date: b.date, created_at: b.createdAt, id: b.id },
    ),
  );
}

export type TimelineDateGroup = {
  date: string;
  entries: TimelineEntry[];
};

export function groupTimelineEntriesByDate(
  entries: TimelineEntry[],
): TimelineDateGroup[] {
  const byDate = new Map<string, TimelineEntry[]>();

  for (const entry of entries) {
    const group = byDate.get(entry.date);
    if (group) {
      group.push(entry);
    } else {
      byDate.set(entry.date, [entry]);
    }
  }

  return Array.from(byDate, ([date, dateEntries]) => ({
    date,
    entries: dateEntries,
  }));
}
