import type { SakememRecord } from "@/lib/types/record";

function escapeCsvCell(value: unknown): string {
  const str = value === null || value === undefined ? "" : String(value);
  // スプレッドシート数式インジェクション対策
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

const CSV_COLUMNS: (keyof SakememRecord)[] = [
  "id",
  "pair_id",
  "date",
  "category",
  "name",
  "producer",
  "style",
  "sub_info",
  "place",
  "rating",
  "flavor_metrics",
  "comment",
  "visibility",
  "hide_place_when_shared",
  "created_at",
];

export function recordsToCsv(records: SakememRecord[]): string {
  const header = CSV_COLUMNS.join(",");
  const rows = records.map((record) =>
    CSV_COLUMNS.map((col) => {
      const value = record[col];
      if (col === "flavor_metrics") {
        return escapeCsvCell(JSON.stringify(value ?? {}));
      }
      return escapeCsvCell(value);
    }).join(","),
  );
  // Excel 等での文字化けを防ぐため UTF-8 BOM を付与
  return `\uFEFF${[header, ...rows].join("\r\n")}`;
}

export function recordsToJson(records: SakememRecord[]): string {
  return JSON.stringify(
    {
      exported_at: new Date().toISOString(),
      count: records.length,
      records,
    },
    null,
    2,
  );
}
