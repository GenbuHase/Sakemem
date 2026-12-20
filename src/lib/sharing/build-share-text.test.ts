import { describe, expect, it, vi } from "vitest";
import type { SakememRecord } from "@/lib/types/record";

vi.mock("./build-share-url", () => ({
  buildRecordShareUrl: (username: string, recordId: string) =>
    `https://sakemem.example/@${username}/${recordId}`,
}));

import {
  buildShareText,
  getPairFoodNames,
  getPairPartnerNames,
} from "./build-share-text";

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
  it("returns only shareable food names from pair records", () => {
    const records = [
      createRecord({ id: "1", category: "beer", name: "IPA" }),
      createRecord({ id: "2", category: "food", name: "枝豆", visibility: "public" }),
      createRecord({ id: "3", category: "food", name: "秘密のつまみ", visibility: "private" }),
      createRecord({ id: "4", category: "food", name: "焼き鳥", visibility: "unlisted" }),
    ];

    expect(getPairFoodNames(records)).toEqual(["枝豆", "焼き鳥"]);
  });
});

describe("getPairPartnerNames", () => {
  it("excludes private partners and self, and returns opposite kind", () => {
    const drink = createRecord({ id: "drink-1", category: "japanese-sake", name: "獺祭" });
    const publicFood = createRecord({ id: "food-1", category: "food", name: "焼き鳥", visibility: "public" });
    const privateFood = createRecord({ id: "food-2", category: "food", name: "非公開おつまみ", visibility: "private" });

    expect(getPairPartnerNames([drink, publicFood, privateFood], drink)).toEqual(["焼き鳥"]);
    expect(getPairPartnerNames([drink, publicFood, privateFood], publicFood)).toEqual(["獺祭"]);
  });
});

describe("buildShareText", () => {
  it("includes name, rating, producer, paired foods, and share URL", () => {
    const text = buildShareText({
      record: createRecord({}),
      username: "genbu",
      pairPartnerNames: ["枝豆", "チーズ"],
    });

    expect(text).toContain("今夜の一杯 🍶");
    expect(text).toContain("新政 No.6（新政酒造） ★5");
    expect(text).toContain("合わせて: 枝豆、チーズ");
    expect(text).toContain(
      "https://sakemem.example/@genbu/00000000-0000-0000-0000-000000000001",
    );
    expect(text).toContain("#Sakemem");
  });

  it("formats food record share text with spacing when rating is null", () => {
    const text = buildShareText({
      record: createRecord({
        category: "food",
        name: "枝豆",
        producer: null,
        rating: null,
      }),
      username: "genbu",
      pairPartnerNames: ["獺祭"],
    });

    expect(text).toContain("今夜のおつまみ 🍽️");
    expect(text).toContain("枝豆 評価なし");
    expect(text).toContain("合わせて: 獺祭");
  });
});
