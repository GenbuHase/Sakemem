import { describe, expect, it, vi } from "vitest";
import type { SakememRecord } from "@/lib/types/record";

vi.mock("./build-share-url", () => ({
  buildRecordShareUrl: (username: string, recordId: string) =>
    `https://sakemem.example/@${username}/${recordId}`,
}));

import { buildShareText, getPairFoodNames } from "./build-share-text";

function createRecord(overrides: Partial<SakememRecord>): SakememRecord {
  return {
    id: "00000000-0000-0000-0000-000000000001",
    user_id: "user-1",
    pair_id: null,
    created_at: "2026-12-20T00:00:00.000Z",
    date: "2026-12-20",
    category: "japanese-sake",
    name: "新政 No.6",
    producer: "新政酒造",
    style: null,
    sub_info: null,
    place: null,
    rating: 5,
    flavor_metrics: {},
    comment: null,
    visibility: "public",
    hide_place_when_shared: false,
    ...overrides,
  };
}

describe("getPairFoodNames", () => {
  it("returns only food names from pair records", () => {
    const records = [
      createRecord({ id: "1", category: "beer", name: "IPA" }),
      createRecord({ id: "2", category: "food", name: "枝豆" }),
      createRecord({ id: "3", category: "food", name: "焼き鳥" }),
    ];

    expect(getPairFoodNames(records)).toEqual(["枝豆", "焼き鳥"]);
  });
});

describe("buildShareText", () => {
  it("includes name, rating, producer, paired foods, and share URL", () => {
    const text = buildShareText({
      record: createRecord({}),
      username: "genbu",
      pairFoodNames: ["枝豆", "チーズ"],
    });

    expect(text).toContain("新政 No.6");
    expect(text).toContain("★5");
    expect(text).toContain("新政酒造");
    expect(text).toContain("枝豆、チーズ");
    expect(text).toContain(
      "https://sakemem.example/@genbu/00000000-0000-0000-0000-000000000001",
    );
    expect(text).toContain("#Sakemem");
  });
});
