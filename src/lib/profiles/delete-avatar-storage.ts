import type { AppSupabaseClient } from "@/lib/supabase/database.types";

const PROFILE_IMAGES_BUCKET = "profile-images";
const PROFILE_IMAGES_MARKER = `/storage/v1/object/public/${PROFILE_IMAGES_BUCKET}/`;

function isSafeObjectPath(objectPath: string): boolean {
  if (
    !objectPath ||
    objectPath.startsWith("/") ||
    objectPath.includes("\\") ||
    objectPath.includes("\0")
  ) {
    return false;
  }
  return !objectPath.split("/").some((segment) => segment === "..");
}

function hasAllowedSupabaseOrigin(
  avatarUrl: URL,
  expectedSupabaseUrl: string,
): boolean {
  try {
    const supabase = new URL(expectedSupabaseUrl);
    const isSecureSupabaseOrigin =
      supabase.protocol === "https:" ||
      (supabase.protocol === "http:" &&
        ["localhost", "127.0.0.1", "[::1]"].includes(supabase.hostname));
    return (
      isSecureSupabaseOrigin &&
      avatarUrl.protocol === supabase.protocol &&
      avatarUrl.origin === supabase.origin
    );
  } catch {
    return false;
  }
}

export function parseProfileImageObjectPath(
  publicUrl: string,
  expectedSupabaseUrl?: string,
): string | null {
  try {
    if (/(?:%2e|\.\.)/i.test(publicUrl)) {
      return null;
    }

    const url = new URL(publicUrl);
    if (
      expectedSupabaseUrl &&
      !hasAllowedSupabaseOrigin(url, expectedSupabaseUrl)
    ) {
      return null;
    }

    const index = url.pathname.indexOf(PROFILE_IMAGES_MARKER);
    if (index === -1) {
      return null;
    }

    const decoded = decodeURIComponent(
      url.pathname.slice(index + PROFILE_IMAGES_MARKER.length),
    );
    return isSafeObjectPath(decoded) ? decoded : null;
  } catch {
    return null;
  }
}

export function isAllowedProfileAvatarUrl(
  avatarUrl: string,
  supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL,
): boolean {
  if (!supabaseUrl) {
    return false;
  }

  return parseProfileImageObjectPath(avatarUrl, supabaseUrl) !== null;
}

export function isOwnedProfileAvatarUrl(
  userId: string,
  avatarUrl: string,
  supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL,
): boolean {
  if (!supabaseUrl) {
    return false;
  }

  const objectPath = parseProfileImageObjectPath(avatarUrl, supabaseUrl);
  return objectPath !== null && isOwnedProfileImagePath(userId, objectPath);
}

export function isOwnedProfileImagePath(
  userId: string,
  objectPath: string,
): boolean {
  return isSafeObjectPath(objectPath) && objectPath.startsWith(`${userId}/`);
}

/** Storage オブジェクトの削除はベストエフォート（失敗しても呼び出し元は続行） */
export async function deleteStoredAvatar(
  supabase: AppSupabaseClient,
  userId: string,
  avatarUrl: string | null | undefined,
): Promise<void> {
  if (!avatarUrl) {
    return;
  }

  const objectPath = parseProfileImageObjectPath(
    avatarUrl,
    process.env.NEXT_PUBLIC_SUPABASE_URL,
  );
  if (!objectPath || !isOwnedProfileImagePath(userId, objectPath)) {
    return;
  }

  const { error } = await supabase.storage
    .from(PROFILE_IMAGES_BUCKET)
    .remove([objectPath]);

  if (error) {
    console.error("deleteStoredAvatar:", error);
  }
}
