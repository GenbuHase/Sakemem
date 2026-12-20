import { describe, expect, it } from "vitest";
import type { SakememRecord } from "@/lib/types/record";
import { buildHistorySuggestions } from "./history-suggestions";

function makeRecord(overrides: Partial<SakememRecord> = {}): SakememRecord {
  return {
    id: "record-1",
    user_id: "user-1",
    pair_id: null,
    created_at: "2026-12-20T00:00:00.000Z",
    date: "2026-12-20",
    category: "beer",
    name: "よなよなエール",
    producer: "ヤッホーブルーイング",
    style: "ale",
    sub_info: null,
    place: "自宅",
    rating: 4,
    flavor_metrics: {},
    comment: null,
    visibility: "private",
    hide_place_when_shared: true,
    ...overrides,
  };
}

describe("buildHistorySuggestions", () => {
  it("deduplicates places case-insensitively and filters names/producers by category", () => {
    const records = [
      makeRecord({ id: "1", category: "beer", name: "IPA", producer: "Brew A", place: "Bar Tokyo" }),
      makeRecord({ id: "2", category: "beer", name: "ipa", producer: "Brew B", place: "bar tokyo" }),
      makeRecord({ id: "3", category: "food", name: "枝豆", producer: null, place: "居酒屋" }),
    ];

    const beerSuggestions = buildHistorySuggestions(records, "beer");
    expect(beerSuggestions.places).toEqual(["Bar Tokyo", "居酒屋"]);
    expect(beerSuggestions.names).toEqual(["IPA"]);
    expect(beerSuggestions.producers).toEqual(["Brew A", "Brew B"]);

    const foodSuggestions = buildHistorySuggestions(records, "food");
    expect(foodSuggestions.names).toEqual(["枝豆"]);
    expect(foodSuggestions.producers).toEqual([]);
  });
});
