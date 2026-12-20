import {
  ALLOWED_MIME_TYPES,
  MAX_AVATAR_BYTES,
  resolveAvatarMimeType,
} from "@/lib/profiles/upload-avatar";
import type { AppSupabaseClient } from "@/lib/supabase/database.types";

export const RECORD_IMAGES_BUCKET = "record-images";
export const MAX_RECORD_IMAGE_BYTES = MAX_AVATAR_BYTES;
export const RECORD_IMAGE_SIGN_EXPIRES_SEC = 3600;

function isSafeObjectPath(objectPath: string): boolean {
  if (
    !objectPath ||
    objectPath.startsWith("/") ||
    objectPath.includes("\\") ||
    objectPath.includes("\0") ||
    /(?:%2e|\.\.)/i.test(objectPath)
  ) {
    return false;
  }
  return !objectPath.split("/").some((segment) => segment === "..");
}

function normalizeAllowedFolders(
  allowedFolders: string | readonly string[],
): readonly string[] {
  return typeof allowedFolders === "string" ? [allowedFolders] : allowedFolders;
}

export function validateRecordImageFile(
  file: Pick<File, "name" | "size" | "type">,
): { ok: true } | { ok: false; error: string } {
  const mimeType = resolveAvatarMimeType(file);
  if (!ALLOWED_MIME_TYPES.has(mimeType)) {
    return {
      ok: false,
      error: "JPEG、PNG、WebP 形式の画像を選んでください。",
    };
  }

  if (file.size > MAX_RECORD_IMAGE_BYTES) {
    return { ok: false, error: "2 MB 以下の画像を選んでください。" };
  }

  return { ok: true };
}

export function isOwnedRecordImagePath(
  allowedFolders: string | readonly string[],
  objectPath: string,
): boolean {
  if (!isSafeObjectPath(objectPath)) {
    return false;
  }
  return normalizeAllowedFolders(allowedFolders).some(
    (folder) => folder.length > 0 && objectPath.startsWith(`${folder}/`),
  );
}

/** Storage オブジェクトの削除はベストエフォート */
export async function deleteStoredRecordImage(
  supabase: AppSupabaseClient,
  allowedFolders: string | readonly string[],
  imagePath: string | null | undefined,
): Promise<void> {
  if (!imagePath || !isOwnedRecordImagePath(allowedFolders, imagePath)) {
    return;
  }

  const { error } = await supabase.storage
    .from(RECORD_IMAGES_BUCKET)
    .remove([imagePath]);

  if (error) {
    console.error("deleteStoredRecordImage:", error);
  }
}

/** 複数の画像パスから署名 URL マップを 1 回のバッチ通信で生成する */
export async function signRecordImageUrls(
  supabase: AppSupabaseClient,
  imagePaths: readonly (string | null | undefined)[],
  expiresIn = RECORD_IMAGE_SIGN_EXPIRES_SEC,
): Promise<Record<string, string>> {
  const uniquePaths = [
    ...new Set(
      imagePaths.filter(
        (path): path is string =>
          typeof path === "string" && path.length > 0 && isSafeObjectPath(path),
      ),
    ),
  ];

  if (uniquePaths.length === 0) {
    return {};
  }

  const { data, error } = await supabase.storage
    .from(RECORD_IMAGES_BUCKET)
    .createSignedUrls(uniquePaths, expiresIn);

  if (error || !data) {
    return {};
  }

  const urls: Record<string, string> = {};
  for (const item of data) {
    if (item.path && item.signedUrl) {
      urls[item.path] = item.signedUrl;
    }
  }
  return urls;
}
