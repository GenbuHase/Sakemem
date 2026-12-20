import { describe, expect, it } from "vitest";
import type { SakememRecord } from "@/lib/types/record";
import { recordsToCsv, recordsToJson } from "./export-records";

function makeRecord(overrides: Partial<SakememRecord> = {}): SakememRecord {
  return {
    id: "record-1",
    user_id: "user-1",
    pair_id: null,
    created_at: "2026-12-20T00:00:00.000Z",
    date: "2026-12-20",
    category: "japanese-sake",
    name: "獺祭",
    producer: "旭酒造",
    style: "daiginjo",
    sub_info: null,
    place: "自宅",
    rating: 5,
    flavor_metrics: { sweetness: 4 },
    comment: "美味しい\nフルーティ",
    visibility: "private",
    hide_place_when_shared: true,
    ...overrides,
  };
}

describe("recordsToCsv", () => {
  it("prepends BOM, escapes quotes/newlines, and neutralizes formula injection", () => {
    const csv = recordsToCsv([
      makeRecord({ name: '=SUM(A1:A2)', comment: 'メモ"引用"\n2行目' }),
    ]);

    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(csv).toContain("'=SUM(A1:A2)");
    expect(csv).toContain('"メモ""引用""\n2行目"');
  });
});

describe("recordsToJson", () => {
  it("serializes count and records array", () => {
    const parsed = JSON.parse(recordsToJson([makeRecord()])) as {
      count: number;
      records: SakememRecord[];
    };

    expect(parsed.count).toBe(1);
    expect(parsed.records[0]?.name).toBe("獺祭");
  });
});
