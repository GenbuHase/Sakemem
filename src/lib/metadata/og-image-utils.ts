import { isAllowedProfileAvatarUrl } from "@/lib/profiles/delete-avatar-storage";

const OG_AVATAR_SIZE = 120;
const OG_AVATAR_MAX_BYTES = 2 * 1024 * 1024;
const OG_AVATAR_TIMEOUT_MS = 5_000;
const CONTROL_CHAR_EXCEPT_LF_PATTERN = /[\u0000-\u0009\u000b-\u001f\u007f]/g;

/** Matches profile bio `maxLength` in profile-settings-form. */
export const OG_BIO_MAX_LENGTH = 200;

/** Fits within the 1200x630 profile OG layout below the header. */
export const OG_BIO_MAX_LINES = 5;
/** Full-width character units per line (1200px canvas, 64px padding, 28px font). */
export const OG_BIO_MAX_WIDTH_UNITS = 36;

export const OG_ELLIPSIS = "……";

export function sanitizeOgText(text: string): string {
  return text.replace(CONTROL_CHAR_EXCEPT_LF_PATTERN, "");
}

export function truncateOgText(text: string, max: number): string {
  const sanitized = sanitizeOgText(text);
  const chars = Array.from(sanitized);
  if (chars.length <= max) {
    return sanitized;
  }
  const ellipsisLength = Array.from(OG_ELLIPSIS).length;
  if (max <= ellipsisLength) {
    return chars.slice(0, Math.max(0, max)).join("");
  }
  return `${chars.slice(0, max - ellipsisLength).join("")}${OG_ELLIPSIS}`;
}

function estimateCharWidthUnits(char: string): number {
  const code = char.codePointAt(0);
  if (code === undefined) {
    return 0;
  }

  if (
    (code >= 0x20 && code <= 0x7e) ||
    char === "'" ||
    char === "."
  ) {
    return 0.52;
  }

  return 1;
}

export function estimateOgTextWidthUnits(text: string): number {
  return Array.from(text).reduce(
    (sum, char) => sum + estimateCharWidthUnits(char),
    0,
  );
}

function findOgLineBreakIndex(chars: string[], maxUnits: number): number {
  let units = 0;
  for (let index = 0; index < chars.length; index++) {
    units += estimateCharWidthUnits(chars[index]);
    if (units <= maxUnits) {
      continue;
    }

    const minBreak = Math.max(1, Math.floor(index * 0.4));
    for (let breakAt = index; breakAt > minBreak; breakAt--) {
      const char = chars[breakAt - 1];
      if (
        char === " " ||
        char === "・" ||
        char === "、" ||
        char === "→" ||
        char === "("
      ) {
        return breakAt;
      }
    }

    return Math.max(1, index);
  }

  return chars.length;
}

const OG_BIO_LINE_PREFIX_PATTERN = /^([┆┊│┃|])\s*/u;

export function splitOgBioLineSegments(line: string): string[] {
  const segments: string[] = [];
  let rest = line;

  const prefixMatch = rest.match(OG_BIO_LINE_PREFIX_PATTERN);
  if (prefixMatch) {
    segments.push(prefixMatch[1]);
    rest = rest.slice(prefixMatch[0].length);
  }

  for (const token of rest.match(/[^\s]+/gu) ?? []) {
    segments.push(token);
  }

  return segments.length > 0 ? segments : [line];
}

function truncateOgLineToWidthUnits(text: string, maxUnits: number): string {
  if (estimateOgTextWidthUnits(text) <= maxUnits) {
    return text;
  }

  const chars = Array.from(text);
  const ellipsisUnits = estimateOgTextWidthUnits(OG_ELLIPSIS);
  let units = 0;
  let cutIndex = 0;

  for (let index = 0; index < chars.length; index++) {
    const charUnits = estimateCharWidthUnits(chars[index]);
    if (units + charUnits + ellipsisUnits > maxUnits) {
      break;
    }
    units += charUnits;
    cutIndex = index + 1;
  }

  return `${chars.slice(0, cutIndex).join("")}${OG_ELLIPSIS}`;
}

export function splitOgBioLines(text: string): string[] {
  const truncated = truncateOgText(text, OG_BIO_MAX_LENGTH);
  const lines: string[] = [];
  let hasOverflow = false;

  for (const paragraph of truncated.split("\n")) {
    if (!paragraph) {
      continue;
    }

    let remaining = Array.from(paragraph);
    while (remaining.length > 0) {
      if (lines.length >= OG_BIO_MAX_LINES) {
        hasOverflow = true;
        break;
      }

      const breakAt = findOgLineBreakIndex(remaining, OG_BIO_MAX_WIDTH_UNITS);
      lines.push(remaining.slice(0, breakAt).join("").trimEnd());
      remaining = Array.from(remaining.slice(breakAt).join("").trimStart());
    }

    if (hasOverflow) {
      break;
    }
  }

  if (hasOverflow && lines.length > 0) {
    const lastIndex = lines.length - 1;
    const lastLine = lines[lastIndex];
    if (!lastLine.endsWith(OG_ELLIPSIS)) {
      lines[lastIndex] = truncateOgLineToWidthUnits(
        `${lastLine}${OG_ELLIPSIS}`,
        OG_BIO_MAX_WIDTH_UNITS,
      );
    }
  }

  return lines;
}

export function isAllowedOgAvatarUrl(
  avatarUrl: string,
  supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL,
): boolean {
  return isAllowedProfileAvatarUrl(avatarUrl, supabaseUrl);
}

const OG_RECORD_IMAGE_MARKER = "/storage/v1/object/sign/record-images/";
const OG_RECORD_IMAGE_SIZE = 360;

export function isAllowedOgRecordImageUrl(
  signedUrl: string,
  supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL,
): boolean {
  if (!supabaseUrl) {
    return false;
  }

  try {
    if (/(?:%2e|\.\.)/i.test(signedUrl)) {
      return false;
    }

    const target = new URL(signedUrl);
    const supabase = new URL(supabaseUrl);
    const isSecureSupabaseOrigin =
      supabase.protocol === "https:" ||
      (supabase.protocol === "http:" &&
        ["localhost", "127.0.0.1", "[::1]"].includes(supabase.hostname));

    return (
      isSecureSupabaseOrigin &&
      target.protocol === supabase.protocol &&
      target.origin === supabase.origin &&
      target.pathname.startsWith(OG_RECORD_IMAGE_MARKER)
    );
  } catch {
    return false;
  }
}

async function fetchAndResizeOgImage(
  imageUrl: string,
  targetSize: number,
): Promise<string | null> {
  try {
    const response = await fetch(imageUrl, {
      redirect: "error",
      signal: AbortSignal.timeout(OG_AVATAR_TIMEOUT_MS),
    });
    if (!response.ok) {
      return null;
    }

    const contentType = response.headers.get("content-type")?.split(";")[0];
    if (!["image/jpeg", "image/png", "image/webp"].includes(contentType ?? "")) {
      return null;
    }

    const contentLength = Number(response.headers.get("content-length") ?? 0);
    if (contentLength > OG_AVATAR_MAX_BYTES) {
      return null;
    }

    const sharp = (await import("sharp")).default;
    const buffer = Buffer.from(await response.arrayBuffer());
    if (buffer.byteLength > OG_AVATAR_MAX_BYTES) {
      return null;
    }

    const png = await sharp(buffer)
      .resize(targetSize, targetSize, { fit: "cover" })
      .png()
      .toBuffer();

    return `data:image/png;base64,${png.toString("base64")}`;
  } catch {
    return null;
  }
}

export async function fetchOgAvatarDataUrl(
  avatarUrl: string | null | undefined,
): Promise<string | null> {
  if (!avatarUrl || !isAllowedOgAvatarUrl(avatarUrl)) {
    return null;
  }

  return fetchAndResizeOgImage(avatarUrl, OG_AVATAR_SIZE);
}

export async function fetchOgRecordImageDataUrl(
  signedUrl: string | null | undefined,
): Promise<string | null> {
  if (!signedUrl || !isAllowedOgRecordImageUrl(signedUrl)) {
    return null;
  }

  return fetchAndResizeOgImage(signedUrl, OG_RECORD_IMAGE_SIZE);
}
