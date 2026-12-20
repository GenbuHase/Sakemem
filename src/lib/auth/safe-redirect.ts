const SAFE_REDIRECT_ORIGIN = "https://sakemem.invalid";
const CONTROL_CHAR_PATTERN = /[\u0000-\u001f\u007f]/;

/**
 * 同一オリジン内の安全な相対パスのみを許可する。
 * オープンリダイレクト（`//evil.com`, `/\evil.com`, `@evil.com` 等）や制御文字を弾く。
 */
export function sanitizeNextPath(
  raw: string | null | undefined,
  fallback = "/records",
): string {
  if (typeof raw !== "string" || raw.length === 0) {
    return fallback;
  }

  if (
    !raw.startsWith("/") ||
    raw.startsWith("//") ||
    raw.startsWith("/\\") ||
    CONTROL_CHAR_PATTERN.test(raw)
  ) {
    return fallback;
  }

  try {
    const parsed = new URL(raw, SAFE_REDIRECT_ORIGIN);
    if (parsed.origin !== SAFE_REDIRECT_ORIGIN) {
      return fallback;
    }
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return fallback;
  }
}
