"use server";

import { randomUUID } from "crypto";
import { after } from "next/server";
import { requireUser } from "@/lib/auth/require-user";
import {
  deleteStoredAvatar,
  isOwnedProfileAvatarUrl,
} from "@/lib/profiles/delete-avatar-storage";
import {
  fetchProfileByUserId,
  insertProfile,
  isUsernameAvailable,
  updateProfileByUserId,
} from "@/lib/profiles/repository";
import type {
  CreateProfileInput,
  Profile,
  UpdateProfileInput,
} from "@/lib/profiles/types";
import { validateAvatarFile } from "@/lib/profiles/upload-avatar";
import {
  normalizeUsername,
  validateUsernameFormat,
} from "@/lib/profiles/validate-username";
import { revalidatePublicProfile } from "@/lib/routing/revalidate-public";
import { buildProfileUrl } from "@/lib/sharing/build-share-url";

export type ProfileActionState = {
  error?: string;
  success?: string;
  profileUrl?: string;
  username?: string;
  profile?: Profile;
};

import type { AppSupabaseClient } from "@/lib/supabase/database.types";

function schedulePublicProfileRevalidation(
  username: string,
  oldUsername?: string,
): void {
  after(() => {
    try {
      revalidatePublicProfile(username, oldUsername);
    } catch (error) {
      console.error("revalidatePublicProfile error:", error);
    }
  });
}

function parseDisplayName(value: FormDataEntryValue | null): string {
  const trimmed = String(value ?? "").trim();
  if (!trimmed || trimmed.length > 50) {
    throw new Error("表示名は1〜50文字で入力してください。");
  }
  return trimmed;
}

function parseBio(value: FormDataEntryValue | null): string | null {
  const trimmed = String(value ?? "").trim();
  if (!trimmed) return null;
  if (trimmed.length > 200) {
    throw new Error("自己紹介は200文字以内で入力してください。");
  }
  return trimmed;
}

async function getOwnedAvatarFolders(
  supabase: AppSupabaseClient,
  userId: string,
): Promise<string[]> {
  const folders = [userId];
  const { data } = await supabase
    .from("avatar_folders")
    .select("folder_id")
    .eq("user_id", userId)
    .maybeSingle();

  if (data?.folder_id && !folders.includes(data.folder_id)) {
    folders.push(data.folder_id);
  }
  return folders;
}

async function resolveAvatarUploadFolder(
  supabase: AppSupabaseClient,
  userId: string,
): Promise<string> {
  const { data, error } = await supabase.rpc("get_or_create_avatar_folder");
  if (!error && typeof data === "string" && data.length > 0) {
    return data;
  }
  // マイグレーション未適用環境への後方互換フォールバック
  return userId;
}

function parseAvatarUrl(
  value: FormDataEntryValue | null,
  allowedFolders: readonly string[],
): string | null | undefined {
  if (value === null) return undefined;
  const trimmed = String(value).trim();
  if (!trimmed) return null;
  if (!isOwnedProfileAvatarUrl(allowedFolders, trimmed)) {
    throw new Error("プロフィール画像URLが不正です。");
  }
  return trimmed;
}

async function validateUsernameForSave(
  supabase: AppSupabaseClient,
  username: string,
  currentUsername?: string,
): Promise<string> {
  const normalized = normalizeUsername(username);
  const formatError = validateUsernameFormat(normalized);
  if (formatError) {
    throw new Error(formatError);
  }

  if (currentUsername && normalized === currentUsername) {
    return normalized;
  }

  const available = await isUsernameAvailable(supabase, normalized);
  if (!available) {
    throw new Error("このユーザー名は使用されています。");
  }

  return normalized;
}

export async function createProfile(
  _prevState: ProfileActionState | null,
  formData: FormData,
): Promise<ProfileActionState> {
  const { supabase, user } = await requireUser();

  try {
    const existing = await fetchProfileByUserId(supabase, user.id);
    if (existing) {
      return { error: "プロフィールはすでに作成されています。" };
    }

    const username = await validateUsernameForSave(
      supabase,
      String(formData.get("username") ?? ""),
    );
    const display_name = parseDisplayName(formData.get("display_name"));
    const bio = parseBio(formData.get("bio"));
    const allowedFolders = await getOwnedAvatarFolders(supabase, user.id);
    const avatar_url =
      parseAvatarUrl(formData.get("avatar_url"), allowedFolders) ?? null;

    const input: CreateProfileInput = { username, display_name, bio, avatar_url };
    const profile = await insertProfile(supabase, user.id, input);

    schedulePublicProfileRevalidation(username);
    return {
      success: "プロフィールを作成しました。",
      profile,
      profileUrl: buildProfileUrl(profile.username),
      username: profile.username,
    };
  } catch (error) {
    return {
      error:
        error instanceof Error
          ? error.message
          : "プロフィールの作成に失敗しました。",
    };
  }
}

export async function updateProfile(
  _prevState: ProfileActionState | null,
  formData: FormData,
): Promise<ProfileActionState> {
  const { supabase, user } = await requireUser();

  try {
    const existing = await fetchProfileByUserId(supabase, user.id);
    if (!existing) {
      return { error: "プロフィールが見つかりません。" };
    }

    const patch: UpdateProfileInput = {
      display_name: parseDisplayName(formData.get("display_name")),
      bio: parseBio(formData.get("bio")),
      username: await validateUsernameForSave(
        supabase,
        String(formData.get("username") ?? ""),
        existing.username,
      ),
    };

    const allowedFolders = await getOwnedAvatarFolders(supabase, user.id);
    const avatarUrl = parseAvatarUrl(formData.get("avatar_url"), allowedFolders);
    if (avatarUrl !== undefined) {
      patch.avatar_url = avatarUrl;
    }

    const updated = await updateProfileByUserId(supabase, user.id, patch);
    if (existing.avatar_url && existing.avatar_url !== updated.avatar_url) {
      await deleteStoredAvatar(supabase, allowedFolders, existing.avatar_url);
    }
    schedulePublicProfileRevalidation(updated.username, existing.username);

    return {
      success: "プロフィールを保存しました。",
      profile: updated,
      profileUrl: buildProfileUrl(updated.username),
      username: updated.username,
    };
  } catch (error) {
    return {
      error:
        error instanceof Error
          ? error.message
          : "プロフィールの更新に失敗しました。",
    };
  }
}

function getAvatarUploadFile(formData: FormData): File | null {
  const entry = formData.get("avatar");
  if (typeof entry === "string" || !(entry instanceof Blob) || entry.size === 0) {
    return null;
  }

  if (entry instanceof File) {
    return entry;
  }

  const blob: Blob = entry;
  return new File([blob], "avatar", {
    type: blob.type || "application/octet-stream",
  });
}

export async function uploadAvatar(
  formData: FormData,
): Promise<ProfileActionState & { url?: string }> {
  const { supabase, user } = await requireUser();
  const file = getAvatarUploadFile(formData);

  if (!file) {
    return { error: "画像ファイルを選択してください。" };
  }

  const validation = validateAvatarFile(file);
  if (!validation.ok) {
    return { error: validation.error };
  }

  const uploadFolder = await resolveAvatarUploadFolder(supabase, user.id);
  const allowedFolders =
    uploadFolder === user.id ? [user.id] : [user.id, uploadFolder];
  const objectPath = `${uploadFolder}/${randomUUID()}.webp`;
  let uploaded = false;

  try {
    const sharp = (await import("sharp")).default;
    const buffer = Buffer.from(await file.arrayBuffer());
    const processed = await sharp(buffer)
      .rotate()
      .resize(512, 512, { fit: "cover" })
      .webp({ quality: 85 })
      .toBuffer();

    const { error: uploadError } = await supabase.storage
      .from("profile-images")
      .upload(objectPath, processed, {
        contentType: "image/webp",
        upsert: false,
      });

    if (uploadError) {
      console.error("uploadAvatar storage error:", uploadError);
      return { error: "画像のアップロードに失敗しました。" };
    }
    uploaded = true;

    const {
      data: { publicUrl },
    } = supabase.storage.from("profile-images").getPublicUrl(objectPath);

    const existing = await fetchProfileByUserId(supabase, user.id);
    const previousUrlRaw =
      existing?.avatar_url ??
      String(formData.get("previous_avatar_url") ?? "").trim();
    const previousUrl = previousUrlRaw || null;
    let updatedProfile: Profile | undefined;
    if (existing) {
      updatedProfile = await updateProfileByUserId(supabase, user.id, {
        avatar_url: publicUrl,
      });
      schedulePublicProfileRevalidation(existing.username);
    }

    if (previousUrl && previousUrl !== publicUrl) {
      await deleteStoredAvatar(supabase, allowedFolders, previousUrl);
    }

    return { url: publicUrl, profile: updatedProfile };
  } catch (error) {
    if (uploaded) {
      const { error: cleanupError } = await supabase.storage
        .from("profile-images")
        .remove([objectPath]);
      if (cleanupError) {
        console.error("uploadAvatar cleanup error:", cleanupError);
      }
    }
    console.error("uploadAvatar processing error:", error);
    return { error: "画像の処理に失敗しました。" };
  }
}

export async function removeAvatar(
  currentUrl?: string | null,
): Promise<ProfileActionState> {
  const { supabase, user } = await requireUser();

  try {
    const allowedFolders = await getOwnedAvatarFolders(supabase, user.id);
    const existing = await fetchProfileByUserId(supabase, user.id);
    const urlToDelete = existing?.avatar_url ?? currentUrl ?? null;

    if (!existing && !urlToDelete) {
      return {};
    }

    if (existing) {
      const profile = await updateProfileByUserId(supabase, user.id, {
        avatar_url: null,
      });
      schedulePublicProfileRevalidation(existing.username);
      await deleteStoredAvatar(supabase, allowedFolders, urlToDelete);
      return {
        success: "プロフィール画像を削除しました。",
        profile,
      };
    }

    await deleteStoredAvatar(supabase, allowedFolders, urlToDelete);

    return { success: "プロフィール画像を削除しました。" };
  } catch (error) {
    console.error("removeAvatar error:", error);
    return { error: "プロフィール画像の削除に失敗しました。" };
  }
}

export async function deleteAccount(
  confirmText: string,
): Promise<ProfileActionState> {
  if (confirmText.trim() !== "削除する") {
    return { error: "確認のため「削除する」と正確に入力してください。" };
  }

  const { supabase, user } = await requireUser();

  try {
    // 1. Storage 上のプロフィール画像・記録画像をベストエフォートで削除（旧 userId フォルダ + 新ランダムフォルダ）
    const existing = await fetchProfileByUserId(supabase, user.id);
    const ownedFolders = await getOwnedAvatarFolders(supabase, user.id);

    for (const bucket of ["profile-images", "record-images"] as const) {
      const pathsToRemove = new Set<string>();
      for (const folder of ownedFolders) {
        const { data: listedFiles } = await supabase.storage
          .from(bucket)
          .list(folder, { limit: 100 });
        for (const item of listedFiles ?? []) {
          if (item.name) {
            pathsToRemove.add(`${folder}/${item.name}`);
          }
        }
      }
      if (pathsToRemove.size > 0) {
        await supabase.storage.from(bucket).remove([...pathsToRemove]);
      }
    }

    // 2. DB 側で auth.users 本人行を削除（profiles / records は CASCADE 削除）
    const { error: deleteError } = await supabase.rpc("delete_own_account");
    if (deleteError) {
      console.error("deleteAccount rpc error:", deleteError);
      return { error: "アカウントの削除に失敗しました。" };
    }

    if (existing?.username) {
      schedulePublicProfileRevalidation(existing.username);
    }

    await supabase.auth.signOut();
    return { success: "アカウントを削除しました。" };
  } catch (error) {
    console.error("deleteAccount error:", error);
    return { error: "アカウントの削除に失敗しました。" };
  }
}
