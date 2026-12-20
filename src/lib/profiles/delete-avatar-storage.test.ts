import { describe, expect, it } from "vitest";
import {
  isOwnedProfileAvatarUrl,
  isOwnedProfileImagePath,
  parseProfileImageObjectPath,
} from "./delete-avatar-storage";

describe("parseProfileImageObjectPath", () => {
  it("extracts object path from a public storage URL", () => {
    const url =
      "https://example.supabase.co/storage/v1/object/public/profile-images/user-id/abc.webp";
    expect(parseProfileImageObjectPath(url)).toBe("user-id/abc.webp");
  });

  it("validates matching Supabase origin when provided", () => {
    const url =
      "https://example.supabase.co/storage/v1/object/public/profile-images/user-id/abc.webp";
    expect(
      parseProfileImageObjectPath(url, "https://example.supabase.co"),
    ).toBe("user-id/abc.webp");
    expect(
      parseProfileImageObjectPath(url, "https://other.supabase.co"),
    ).toBeNull();
  });

  it("rejects traversal segments and unrelated URLs", () => {
    expect(
      parseProfileImageObjectPath(
        "https://example.supabase.co/storage/v1/object/public/profile-images/user-id/%2e%2e/secret.webp",
      ),
    ).toBeNull();
    expect(
      parseProfileImageObjectPath("https://example.com/avatar.png"),
    ).toBeNull();
  });
});

describe("isOwnedProfileImagePath", () => {
  it("accepts paths under the user folder", () => {
    expect(isOwnedProfileImagePath("user-id", "user-id/abc.webp")).toBe(true);
  });

  it("rejects paths owned by another user or with traversal", () => {
    expect(isOwnedProfileImagePath("user-id", "other-user/abc.webp")).toBe(false);
    expect(isOwnedProfileImagePath("user-id", "user-id/../other/abc.webp")).toBe(
      false,
    );
  });
});

describe("isOwnedProfileAvatarUrl", () => {
  it("accepts only same-origin profile-images URLs under the user folder", () => {
    const supabaseUrl = "https://example.supabase.co";
    expect(
      isOwnedProfileAvatarUrl(
        "user-1",
        "https://example.supabase.co/storage/v1/object/public/profile-images/user-1/avatar.webp",
        supabaseUrl,
      ),
    ).toBe(true);
    expect(
      isOwnedProfileAvatarUrl(
        "user-1",
        "https://example.supabase.co/storage/v1/object/public/profile-images/user-2/avatar.webp",
        supabaseUrl,
      ),
    ).toBe(false);
    expect(
      isOwnedProfileAvatarUrl(
        "user-1",
        "https://evil.example/storage/v1/object/public/profile-images/user-1/avatar.webp",
        supabaseUrl,
      ),
    ).toBe(false);
  });

  it("supports both legacy user id and randomized avatar folder", () => {
    const supabaseUrl = "https://example.supabase.co";
    const allowedFolders = ["user-1", "folder-random-uuid"];
    expect(
      isOwnedProfileAvatarUrl(
        allowedFolders,
        "https://example.supabase.co/storage/v1/object/public/profile-images/user-1/old.webp",
        supabaseUrl,
      ),
    ).toBe(true);
    expect(
      isOwnedProfileAvatarUrl(
        allowedFolders,
        "https://example.supabase.co/storage/v1/object/public/profile-images/folder-random-uuid/new.webp",
        supabaseUrl,
      ),
    ).toBe(true);
    expect(
      isOwnedProfileAvatarUrl(
        allowedFolders,
        "https://example.supabase.co/storage/v1/object/public/profile-images/other-folder/new.webp",
        supabaseUrl,
      ),
    ).toBe(false);
  });
});
