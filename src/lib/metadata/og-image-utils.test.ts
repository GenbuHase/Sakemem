import { describe, expect, it } from "vitest";
import {
  OG_BIO_MAX_LENGTH,
  OG_ELLIPSIS,
  isAllowedOgAvatarUrl,
  isAllowedOgRecordImageUrl,
  sanitizeOgText,
  splitOgBioLineSegments,
  splitOgBioLines,
  truncateOgText,
} from "./og-image-utils";

describe("sanitizeOgText", () => {
  it("keeps Japanese and Latin text", () => {
    expect(sanitizeOgText("晩酌メモ @SU_Mentsuyu")).toBe(
      "晩酌メモ @SU_Mentsuyu",
    );
  });

  it("keeps box-drawing and arrow symbols", () => {
    expect(sanitizeOgText("⇢┊装飾テキスト")).toBe("⇢┊装飾テキスト");
  });

  it("keeps supplementary-plane characters such as emoji", () => {
    expect(sanitizeOgText("乾杯🍶")).toBe("乾杯🍶");
  });

  it("removes control characters except line feeds", () => {
    expect(sanitizeOgText("乾杯\u0000\u0007\nメモ\u001f")).toBe("乾杯\nメモ");
  });
});

describe("truncateOgText", () => {
  it("returns sanitized text when within the limit", () => {
    expect(truncateOgText("短い自己紹介", OG_BIO_MAX_LENGTH)).toBe(
      "短い自己紹介",
    );
  });

  it("appends ellipsis when text exceeds the limit", () => {
    const longBio = "あ".repeat(OG_BIO_MAX_LENGTH + 20);
    expect(truncateOgText(longBio, OG_BIO_MAX_LENGTH)).toBe(
      `${"あ".repeat(OG_BIO_MAX_LENGTH - OG_ELLIPSIS.length)}${OG_ELLIPSIS}`,
    );
  });

  it("truncates emoji like other characters", () => {
    const text = `${"あ".repeat(OG_BIO_MAX_LENGTH - 1)}🍶`;
    expect(truncateOgText(text, OG_BIO_MAX_LENGTH)).toBe(text);
    const over = `${"あ".repeat(OG_BIO_MAX_LENGTH)}🍶`;
    expect(truncateOgText(over, OG_BIO_MAX_LENGTH)).toBe(
      `${"あ".repeat(OG_BIO_MAX_LENGTH - OG_ELLIPSIS.length)}${OG_ELLIPSIS}`,
    );
  });

  it("handles max lengths shorter than ellipsis without negative slices", () => {
    expect(truncateOgText("あいうえお", 2)).toBe("あい");
    expect(truncateOgText("あいうえお", 0)).toBe("");
  });
});

describe("splitOgBioLines", () => {
  it("preserves explicit line breaks", () => {
    const bio = [
      "TSU20C(心理) → Saitama Univ. '21PS(教育特支) → Web Engineer '25",
      "┆小学1種・中高1種(英語)・特支1種・幼稚園2種取得済┆",
      "Sci-mates 2023 準グランプリ",
    ].join("\n");

    expect(splitOgBioLines(bio)).toEqual([
      "TSU20C(心理) → Saitama Univ. '21PS(教育特支) → Web Engineer '25",
      "┆小学1種・中高1種(英語)・特支1種・幼稚園2種取得済┆",
      "Sci-mates 2023 準グランプリ",
    ]);
  });

  it("appends ellipsis when lines exceed the layout limit", () => {
    const bio = Array.from({ length: 6 }, (_, index) => `行${index + 1}`).join(
      "\n",
    );

    const lines = splitOgBioLines(bio);
    expect(lines).toHaveLength(5);
    expect(lines[4]).toMatch(/……$/);
  });
});

describe("splitOgBioLineSegments", () => {
  it("isolates line-prefix symbols from following latin words", () => {
    expect(splitOgBioLineSegments("┆Saidai Contest 2023 準グランプリ")).toEqual(
      ["┆", "Saidai", "Contest", "2023", "準グランプリ"],
    );
  });
});

describe("isAllowedOgAvatarUrl", () => {
  const supabaseUrl = "https://example.supabase.co";

  it("allows public profile images from the configured Supabase origin", () => {
    expect(
      isAllowedOgAvatarUrl(
        `${supabaseUrl}/storage/v1/object/public/profile-images/user/avatar.webp`,
        supabaseUrl,
      ),
    ).toBe(true);
  });

  it("rejects external origins and other buckets", () => {
    expect(
      isAllowedOgAvatarUrl(
        "https://attacker.example/internal",
        supabaseUrl,
      ),
    ).toBe(false);
    expect(
      isAllowedOgAvatarUrl(
        `${supabaseUrl}/storage/v1/object/public/other/avatar.webp`,
        supabaseUrl,
      ),
    ).toBe(false);
  });

  it("allows plain HTTP only for a local Supabase origin", () => {
    const localUrl = "http://127.0.0.1:54321";
    expect(
      isAllowedOgAvatarUrl(
        `${localUrl}/storage/v1/object/public/profile-images/user/avatar.webp`,
        localUrl,
      ),
    ).toBe(true);
    expect(
      isAllowedOgAvatarUrl(
        "http://example.com/storage/v1/object/public/profile-images/avatar.webp",
        "http://example.com",
      ),
    ).toBe(false);
  });
});

describe("isAllowedOgRecordImageUrl", () => {
  it("accepts only matching Supabase origin signed record-images URLs", () => {
    const supabaseUrl = "https://example.supabase.co";
    expect(
      isAllowedOgRecordImageUrl(
        "https://example.supabase.co/storage/v1/object/sign/record-images/folder-1/photo.webp?token=abc",
        supabaseUrl,
      ),
    ).toBe(true);
    expect(
      isAllowedOgRecordImageUrl(
        "https://other.supabase.co/storage/v1/object/sign/record-images/folder-1/photo.webp?token=abc",
        supabaseUrl,
      ),
    ).toBe(false);
    expect(
      isAllowedOgRecordImageUrl(
        "https://example.supabase.co/storage/v1/object/sign/record-images/folder-1/%2e%2e/secret.webp?token=abc",
        supabaseUrl,
      ),
    ).toBe(false);
  });
});
