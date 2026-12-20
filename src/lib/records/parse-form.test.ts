import { describe, expect, it } from "vitest";
import {
  RECORD_FIELD_MAX_LENGTHS,
  isValidRecordDate,
  parseRecordCategory,
  parseRecordWritePayload,
  validateRecordPayloadLengths,
} from "./parse-form";

describe("isValidRecordDate", () => {
  it("accepts real YYYY-MM-DD dates", () => {
    expect(isValidRecordDate("2026-12-20")).toBe(true);
    expect(isValidRecordDate("2024-02-29")).toBe(true);
  });

  it("rejects malformed or impossible dates", () => {
    expect(isValidRecordDate("2026-02-29")).toBe(false);
    expect(isValidRecordDate("2026-13-01")).toBe(false);
    expect(isValidRecordDate("2026/12/20")).toBe(false);
    expect(isValidRecordDate("2026-12-20T00:00:00Z")).toBe(false);
  });
});

describe("parseRecordCategory", () => {
  it("accepts known categories and rejects unknown values", () => {
    expect(parseRecordCategory("wine")).toBe("wine");
    expect(parseRecordCategory("food")).toBe("food");
    expect(parseRecordCategory("invalid")).toBeNull();
  });
});

describe("parseRecordWritePayload", () => {
  it("parses style-aware flavor metrics and respects explicit null place", () => {
    const formData = new FormData();
    formData.set("place", "フォーム上の店名");
    formData.set("record_style", "white");
    formData.set("record_producer", "ワイナリー");
    formData.set("record_rating", "5");
    formData.set("record_flavor_acidity", "4");
    formData.set("record_flavor_tannin", "3"); // 白ワインでは無効な軸
    formData.set("record_flavor_sweetness", "6"); // 範囲外
    formData.set("visibility", "public");
    formData.set("hide_place_when_shared", "on");

    const payload = parseRecordWritePayload(formData, {
      prefix: "record",
      date: "2026-12-20",
      category: "wine",
      name: "シャルドネ",
      place: null,
    });

    expect(payload).toEqual({
      date: "2026-12-20",
      category: "wine",
      name: "シャルドネ",
      producer: "ワイナリー",
      style: "white",
      sub_info: null,
      place: null,
      rating: 5,
      flavor_metrics: { acidity: 4 },
      comment: null,
      visibility: "public",
      hide_place_when_shared: true,
    });
  });

  it("clears producer and style for food records", () => {
    const formData = new FormData();
    formData.set("pair_0_producer", "無視されるべき");
    formData.set("pair_0_style", "red");
    formData.set("visibility", "unknown");

    const payload = parseRecordWritePayload(formData, {
      prefix: "pair_0",
      date: "2026-12-20",
      category: "food",
      name: "枝豆",
    });

    expect(payload.producer).toBeNull();
    expect(payload.style).toBeNull();
    expect(payload.visibility).toBe("private");
  });
});

describe("validateRecordPayloadLengths", () => {
  it("accepts payloads within limits and rejects overly long text", () => {
    expect(
      validateRecordPayloadLengths({
        name: "あ".repeat(RECORD_FIELD_MAX_LENGTHS.name),
        producer: null,
        sub_info: null,
        place: null,
        comment: "い".repeat(RECORD_FIELD_MAX_LENGTHS.comment),
      }),
    ).toBeNull();

    expect(
      validateRecordPayloadLengths({
        name: "あ".repeat(RECORD_FIELD_MAX_LENGTHS.name + 1),
        producer: null,
        sub_info: null,
        place: null,
        comment: null,
      }),
    ).not.toBeNull();
  });
});
