import { describe, expect, it } from "vitest";
import {
  extractRecordDraftFromFormData,
  hasDraftContent,
} from "./draft-storage";

describe("draft-storage helpers", () => {
  it("extracts main and paired food fields from FormData", () => {
    const formData = new FormData();
    formData.set("date", "2026-12-20");
    formData.set("place", "近所の居酒屋");
    formData.set("record_name", "獺祭");
    formData.set("record_producer", "旭酒造");
    formData.set("record_style", "daiginjo");
    formData.set("record_rating", "5");
    formData.set("record_flavor_sweetness", "4");
    formData.set("record_comment", "うまい");
    formData.set("visibility", "unlisted");
    formData.set("hide_place_when_shared", "on");
    formData.set("pair_0_name", "枝豆");
    formData.set("pair_0_rating", "4");

    const draft = extractRecordDraftFromFormData(formData, "japanese-sake", true, 1);

    expect(draft.place).toBe("近所の居酒屋");
    expect(draft.visibility).toBe("unlisted");
    expect(draft.hidePlaceWhenShared).toBe(true);
    expect(draft.main).toMatchObject({
      name: "獺祭",
      producer: "旭酒造",
      style: "daiginjo",
      rating: 5,
      flavor_metrics: { sweetness: 4 },
      comment: "うまい",
    });
    expect(draft.pairFoods).toEqual([
      {
        name: "枝豆",
        sub_info: "",
        rating: 4,
        flavor_metrics: {},
        comment: "",
      },
    ]);
    expect(hasDraftContent(draft)).toBe(true);
  });

  it("treats blank drafts as empty", () => {
    const formData = new FormData();
    const draft = extractRecordDraftFromFormData(formData, "beer", false, 0);
    expect(hasDraftContent(draft)).toBe(false);
  });
});
