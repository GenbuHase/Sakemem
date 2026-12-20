import { describe, expect, it } from "vitest";
import { getClientAuthRedirect } from "./client-guard";
import { sanitizeNextPath } from "./safe-redirect";

describe("sanitizeNextPath", () => {
  it("keeps valid relative app paths including query and hash", () => {
    expect(sanitizeNextPath("/records/123/edit?tab=pair#top")).toBe(
      "/records/123/edit?tab=pair#top",
    );
  });

  it("rejects protocol-relative, backslash, userinfo, and host-like paths", () => {
    expect(sanitizeNextPath("//example.com")).toBe("/records");
    expect(sanitizeNextPath("/\\example.com")).toBe("/records");
    expect(sanitizeNextPath("https://example.com")).toBe("/records");
    expect(sanitizeNextPath("@evil.com")).toBe("/records");
    expect(sanitizeNextPath(".evil.com")).toBe("/records");
    expect(sanitizeNextPath("/records\nLocation: https://evil.com")).toBe(
      "/records",
    );
  });

  it("returns custom fallback when invalid", () => {
    expect(sanitizeNextPath(null, "/")).toBe("/");
    expect(sanitizeNextPath("", "/")).toBe("/");
  });
});

describe("getClientAuthRedirect", () => {
  it("waits while loading and allows authenticated users", () => {
    expect(getClientAuthRedirect("loading", "/records")).toBeNull();
    expect(getClientAuthRedirect("authenticated", "/records")).toBeNull();
  });

  it("keeps the requested private path for anonymous users", () => {
    expect(
      getClientAuthRedirect("anonymous", "/records/record-1/edit"),
    ).toBe(
      "/login?next=%2Frecords%2Frecord-1%2Fedit",
    );
  });

  it("falls back when the pathname is not a safe app path", () => {
    expect(getClientAuthRedirect("anonymous", "//example.com")).toBe(
      "/login?next=%2Frecords",
    );
    expect(getClientAuthRedirect("anonymous", "/\\example.com")).toBe(
      "/login?next=%2Frecords",
    );
  });
});
