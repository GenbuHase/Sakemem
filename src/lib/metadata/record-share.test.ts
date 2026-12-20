import { describe, expect, it } from "vitest";
import type { SharedRecord } from "@/lib/sharing/mask-record";
import type { SakememRecord } from "@/lib/types/record";
import {
  buildRecordShareDescription,
  buildRecordShareMetadataInput,
} from "./record-share";

function makeRecord(overrides: Partial<SakememRecord> = {}): SakememRecord {
  return {
    id: "record-1",
    user_id: "shared",
    pair_id: "pair-1",
    created_at: "",
    date: "2026-12-20",
    category: "japanese-sake",
    name: "獺祭",
    producer: "旭酒造",
    style: "daiginjo",
    sub_info: null,
    place: null,
    rating: 5,
    flavor_metrics: {},
    comment: "香りが華やか",
    visibility: "public",
    hide_place_when_shared: true,
    image_path: null,
    ...overrides,
  };
}

describe("buildRecordShareDescription", () => {
  it("shows only shareable opposite-kind pair names for drinks and foods", () => {
    const drink = makeRecord({ id: "drink-1", category: "japanese-sake", name: "獺祭" });
    const publicFood = makeRecord({ id: "food-1", category: "food", name: "枝豆", producer: null });
    const privateFood = makeRecord({ id: "food-2", category: "food", name: "秘密の料理", visibility: "private" });

    expect(buildRecordShareDescription(drink, [drink, publicFood, privateFood])).toBe(
      "旭酒造 · 合わせて: 枝豆 · 香りが華やか",
    );
    expect(buildRecordShareDescription(publicFood, [drink, publicFood, privateFood])).toBe(
      "合わせて: 獺祭 · 香りが華やか",
    );
  });
});

describe("buildRecordShareMetadataInput", () => {
  it("marks unlisted records as noindex and public records as indexable", () => {
    const base: SharedRecord = {
      id: "record-1",
      pair_id: null,
      date: "2026-12-20",
      category: "beer",
      name: "IPA",
      producer: null,
      style: null,
      sub_info: null,
      place: null,
      rating: null,
      flavor_metrics: {},
      comment: null,
      visibility: "unlisted",
      hide_place_when_shared: true,
      profile_username: "genbu",
      profile_display_name: "Genbu",
      profile_bio: null,
      profile_avatar_url: null,
    };

    expect(buildRecordShareMetadataInput(base).robots).toEqual({
      index: false,
      follow: false,
    });
    expect(
      buildRecordShareMetadataInput({ ...base, visibility: "public" }).robots,
    ).toEqual({ index: true, follow: true });
  });
});
