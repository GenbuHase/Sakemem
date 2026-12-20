import { describe, expect, it } from "vitest";
import {
  isOwnedRecordImagePath,
  MAX_RECORD_IMAGE_BYTES,
  validateRecordImageFile,
} from "./record-image";

describe("validateRecordImageFile", () => {
  it("accepts JPEG, PNG, WebP within 2MB", () => {
    expect(
      validateRecordImageFile({
        name: "photo.jpg",
        size: 512_000,
        type: "image/jpeg",
      }),
    ).toEqual({ ok: true });
    expect(
      validateRecordImageFile({
        name: "photo.webp",
        size: MAX_RECORD_IMAGE_BYTES,
        type: "image/webp",
      }),
    ).toEqual({ ok: true });
  });

  it("rejects unsupported MIME types and oversized files", () => {
    expect(
      validateRecordImageFile({
        name: "photo.gif",
        size: 1000,
        type: "image/gif",
      }).ok,
    ).toBe(false);
    expect(
      validateRecordImageFile({
        name: "photo.png",
        size: MAX_RECORD_IMAGE_BYTES + 1,
        type: "image/png",
      }).ok,
    ).toBe(false);
  });
});

describe("isOwnedRecordImagePath", () => {
  it("allows paths under legacy userId or randomized folder", () => {
    const folders = ["user-1", "folder-uuid"];
    expect(isOwnedRecordImagePath(folders, "user-1/a.webp")).toBe(true);
    expect(isOwnedRecordImagePath(folders, "folder-uuid/b.webp")).toBe(true);
    expect(isOwnedRecordImagePath(folders, "other/c.webp")).toBe(false);
    expect(isOwnedRecordImagePath(folders, "folder-uuid/../other/c.webp")).toBe(
      false,
    );
    expect(isOwnedRecordImagePath(folders, "folder-uuid/%2e%2e/c.webp")).toBe(
      false,
    );
  });
});
