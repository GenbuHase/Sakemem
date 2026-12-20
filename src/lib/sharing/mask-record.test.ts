import { describe, expect, it } from "vitest";
import {
  maskRecordPlace,
  sharedRecordToSakememRecord,
  type SharedRecord,
} from "./mask-record";

const baseSharedRecord: SharedRecord = {
  id: "00000000-0000-0000-0000-000000000001",
  pair_id: null,
  date: "2026-12-20",
  category: "japanese-sake",
  name: "而今",
  producer: "木屋正酒造",
  style: "junmai",
  sub_info: null,
  place: "秘密の居酒屋",
  rating: 5,
  flavor_metrics: { sweetness: 4 },
  comment: "おいしい",
  visibility: "public",
  hide_place_when_shared: true,
  profile_username: "genbu",
  profile_display_name: "Genbu",
  profile_bio: null,
  profile_avatar_url: null,
};

describe("maskRecordPlace", () => {
  it("hides place when hide_place_when_shared is true", () => {
    expect(maskRecordPlace(baseSharedRecord).place).toBeNull();
  });

  it("returns place when hide_place_when_shared is false", () => {
    expect(
      maskRecordPlace({
        ...baseSharedRecord,
        hide_place_when_shared: false,
      }).place,
    ).toBe("秘密の居酒屋");
  });
});

describe("sharedRecordToSakememRecord", () => {
  it("masks place when converting to SakememRecord", () => {
    const record = sharedRecordToSakememRecord(baseSharedRecord);
    expect(record.place).toBeNull();
    expect(record.name).toBe("而今");
    expect(record.user_id).toBe("shared");
  });
});
