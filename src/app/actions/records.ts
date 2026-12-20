"use server";

import { randomUUID } from "crypto";
import { after } from "next/server";
import { requireUser } from "@/lib/auth/require-user";
import { isFoodCategory } from "@/lib/constants/categories";
import { fetchProfileByUserId } from "@/lib/profiles/repository";
import {
  deleteStoredRecordImage,
  isOwnedRecordImagePath,
  RECORD_IMAGE_SIGN_EXPIRES_SEC,
  RECORD_IMAGES_BUCKET,
  validateRecordImageFile,
} from "@/lib/records/record-image";
import {
  isValidRecordDate,
  parsePlace,
  parseRecordCategory,
  parseRecordWritePayload,
  parseString,
  validateRecordPayloadLengths,
} from "@/lib/records/parse-form";
import {
  deleteRecordWithPairCleanupRpc,
  fetchRecordById,
  fetchRecordsByPairId,
  insertRecords,
  linkRecordPairRpc,
  unlinkRecordPairRpc,
  updateRecordById,
  type RecordInsert,
} from "@/lib/records/repository";
import {
  revalidatePublicProfile,
  revalidatePublicRecords,
} from "@/lib/routing/revalidate-public";
import type { AppSupabaseClient } from "@/lib/supabase/database.types";
import type { SakememRecord } from "@/lib/types/record";
import { isUuid } from "@/lib/utils/is-uuid";

const MAX_PAIR_FOOD_COUNT = 20;

export type RecordActionState = {
  error?: string;
  records?: SakememRecord[];
  removedIds?: string[];
};

export type RecordImageUploadResult = {
  error?: string;
  imagePath?: string;
  previewUrl?: string;
};

async function getOwnedImageFolders(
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

async function resolveImageUploadFolder(
  supabase: AppSupabaseClient,
  userId: string,
): Promise<string> {
  const { data, error } = await supabase.rpc("get_or_create_avatar_folder");
  if (!error && typeof data === "string" && data.length > 0) {
    return data;
  }
  return userId;
}

function parseRecordImagePath(
  formData: FormData,
  allowedFolders: readonly string[],
): string | null | undefined {
  const entry = formData.get("image_path");
  if (entry === null) return undefined;
  const trimmed = String(entry).trim();
  if (!trimmed) return null;
  if (!isOwnedRecordImagePath(allowedFolders, trimmed)) {
    throw new Error("記録画像のパスが不正です。");
  }
  return trimmed;
}

function getUploadedImageFile(formData: FormData): File | null {
  const entry = formData.get("image");
  if (typeof entry === "string" || !(entry instanceof Blob) || entry.size === 0) {
    return null;
  }
  if (entry instanceof File) {
    return entry;
  }
  const blob: Blob = entry;
  return new File([blob], "record-image", {
    type: blob.type || "application/octet-stream",
  });
}

async function revalidateSharedRecords(
  supabase: AppSupabaseClient,
  userId: string,
  recordIds: readonly string[],
): Promise<void> {
  try {
    const profile = await fetchProfileByUserId(supabase, userId);
    if (!profile) return;

    revalidatePublicRecords(profile.username, recordIds);
  } catch (error) {
    console.error("revalidateSharedRecords error:", error);
  }
}

function scheduleSharedRecordsRevalidation(
  supabase: AppSupabaseClient,
  userId: string,
  recordIds: readonly string[],
): void {
  after(() => revalidateSharedRecords(supabase, userId, recordIds));
}

function schedulePublicProfileRevalidationIfNeeded(
  supabase: AppSupabaseClient,
  userId: string,
  inserts: RecordInsert[],
): void {
  const hasPublicRecord = inserts.some(
    (insert) => insert.visibility === "public",
  );
  if (!hasPublicRecord) return;

  after(async () => {
    try {
      const profile = await fetchProfileByUserId(supabase, userId);
      if (profile) {
        revalidatePublicProfile(profile.username);
      }
    } catch (error) {
      console.error("revalidatePublicProfile error:", error);
    }
  });
}

function toErrorState(error: unknown, fallback: string): RecordActionState {
  if (error instanceof Error && error.message) {
    return { error: error.message };
  }
  console.error("Record action error:", error);
  return { error: fallback };
}

export async function createRecords(
  _prevState: RecordActionState | null,
  formData: FormData,
): Promise<RecordActionState> {
  const { supabase, user } = await requireUser();

  const date = parseString(formData, "date");
  const rawCategory = parseString(formData, "category");
  const name = parseString(formData, "record_name");

  if (!date || !rawCategory || !name) {
    return { error: "日付、カテゴリ、名前は必須です。" };
  }
  if (!isValidRecordDate(date)) {
    return { error: "日付の形式が不正です。" };
  }

  const category = parseRecordCategory(rawCategory);
  if (!category) {
    return { error: "カテゴリが不正です。" };
  }

  const includePairFood =
    !isFoodCategory(category) && formData.get("include_pair_food") === "on";
  const pairId = includePairFood ? randomUUID() : null;
  const place = parsePlace(formData);

  const mainPayload = parseRecordWritePayload(formData, {
    prefix: "record",
    date,
    category,
    name,
    place,
  });
  const mainLengthError = validateRecordPayloadLengths(mainPayload);
  if (mainLengthError) {
    return { error: mainLengthError };
  }

  let mainImagePath: string | null = null;
  if (formData.has("image_path")) {
    try {
      const allowedFolders = await getOwnedImageFolders(supabase, user.id);
      mainImagePath = parseRecordImagePath(formData, allowedFolders) ?? null;
    } catch (error) {
      return toErrorState(error, "記録画像のパスが不正です。");
    }
  }

  const inserts: RecordInsert[] = [
    {
      user_id: user.id,
      pair_id: pairId,
      ...mainPayload,
      ...(mainImagePath ? { image_path: mainImagePath } : {}),
    },
  ];

  if (includePairFood && pairId) {
    const pairFoodCount = Number(formData.get("pair_food_count") ?? 1);
    if (
      !Number.isInteger(pairFoodCount) ||
      pairFoodCount < 1 ||
      pairFoodCount > MAX_PAIR_FOOD_COUNT
    ) {
      return {
        error: `おつまみは1〜${MAX_PAIR_FOOD_COUNT}件で指定してください。`,
      };
    }

    for (let index = 0; index < pairFoodCount; index += 1) {
      const prefix = `pair_${index}`;
      const pairName = parseString(formData, `${prefix}_name`);

      if (!pairName) {
        return { error: `おつまみ ${index + 1} の名前を入力してください。` };
      }

      const pairPayload = parseRecordWritePayload(formData, {
        prefix,
        date,
        category: "food",
        name: pairName,
        place,
      });
      const pairLengthError = validateRecordPayloadLengths(
        pairPayload,
        `おつまみ ${index + 1}`,
      );
      if (pairLengthError) {
        return { error: pairLengthError };
      }

      inserts.push({
        user_id: user.id,
        pair_id: pairId,
        ...pairPayload,
      });
    }
  }

  try {
    const records = await insertRecords(supabase, inserts);
    schedulePublicProfileRevalidationIfNeeded(supabase, user.id, inserts);
    return { records };
  } catch (error) {
    return toErrorState(error, "記録の保存に失敗しました。");
  }
}

export async function updateRecord(
  _prevState: RecordActionState | null,
  formData: FormData,
): Promise<RecordActionState> {
  const { supabase, user } = await requireUser();

  const id = parseString(formData, "id");
  const date = parseString(formData, "date");
  const rawCategory = parseString(formData, "category");
  const name = parseString(formData, "record_name");

  if (!id || !date || !rawCategory || !name) {
    return { error: "必須項目を入力してください。" };
  }
  if (!isUuid(id)) {
    return { error: "記録IDが不正です。" };
  }
  if (!isValidRecordDate(date)) {
    return { error: "日付の形式が不正です。" };
  }

  const category = parseRecordCategory(rawCategory);
  if (!category) {
    return { error: "カテゴリが不正です。" };
  }

  try {
    const existing = await fetchRecordById(supabase, id);
    if (!existing) {
      return { error: "記録が見つかりません。" };
    }
    if (isFoodCategory(existing.category) !== isFoodCategory(category)) {
      return { error: "お酒とおつまみの種別は変更できません。" };
    }

    const payload = parseRecordWritePayload(formData, {
      prefix: "record",
      date,
      category,
      name,
    });
    const lengthError = validateRecordPayloadLengths(payload);
    if (lengthError) {
      return { error: lengthError };
    }

    const allowedFolders = await getOwnedImageFolders(supabase, user.id);
    const parsedImagePath = parseRecordImagePath(formData, allowedFolders);
    const updatePatch =
      parsedImagePath !== undefined
        ? { ...payload, image_path: parsedImagePath }
        : payload;

    const record = await updateRecordById(supabase, id, updatePatch);
    if (
      parsedImagePath !== undefined &&
      existing.image_path &&
      existing.image_path !== parsedImagePath
    ) {
      await deleteStoredRecordImage(supabase, allowedFolders, existing.image_path);
    }

    const pairMemberIds = record.pair_id
      ? await fetchRecordsByPairId(supabase, record.pair_id)
          .then((members) => members.map((member) => member.id))
          .catch(() => [])
      : [];
    scheduleSharedRecordsRevalidation(supabase, user.id, [
      id,
      ...pairMemberIds,
    ]);
    return { records: [record] };
  } catch (error) {
    return toErrorState(error, "記録の更新に失敗しました。");
  }
}

export async function unlinkRecordPair(
  _prevState: RecordActionState | null,
  formData: FormData,
): Promise<RecordActionState> {
  const { supabase, user } = await requireUser();
  const id = parseString(formData, "id");

  if (!id) {
    return { error: "記録が指定されていません。" };
  }
  if (!isUuid(id)) {
    return { error: "記録IDが不正です。" };
  }

  try {
    const records = await unlinkRecordPairRpc(supabase, id);
    scheduleSharedRecordsRevalidation(
      supabase,
      user.id,
      records.map((candidate) => candidate.id),
    );
    return { records };
  } catch (error) {
    return toErrorState(error, "ペアの解除に失敗しました。");
  }
}

export async function linkRecordPair(
  _prevState: RecordActionState | null,
  formData: FormData,
): Promise<RecordActionState> {
  const { supabase, user } = await requireUser();
  const id = parseString(formData, "id");
  const partnerId = parseString(formData, "partner_id");

  if (!id) {
    return { error: "記録が指定されていません。" };
  }
  if (!partnerId) {
    return { error: "ペアにする記録を選択してください。" };
  }
  if (!isUuid(id) || !isUuid(partnerId)) {
    return { error: "記録IDが不正です。" };
  }

  try {
    const records = await linkRecordPairRpc(supabase, id, partnerId);
    const affectedIds =
      records.length > 0
        ? records.map((candidate) => candidate.id)
        : [id, partnerId];
    scheduleSharedRecordsRevalidation(supabase, user.id, affectedIds);
    return { records };
  } catch (error) {
    return toErrorState(error, "ペアの設定に失敗しました。");
  }
}

export async function deleteRecord(id: string): Promise<RecordActionState> {
  if (!isUuid(id)) {
    return { error: "記録IDが不正です。" };
  }

  const { supabase, user } = await requireUser();

  try {
    const existing = await fetchRecordById(supabase, id).catch(() => null);
    const remainingPairRecords = await deleteRecordWithPairCleanupRpc(
      supabase,
      id,
    );
    if (existing?.image_path) {
      const allowedFolders = await getOwnedImageFolders(supabase, user.id);
      await deleteStoredRecordImage(supabase, allowedFolders, existing.image_path);
    }
    const affectedIds = [
      id,
      ...remainingPairRecords.map((candidate) => candidate.id),
    ];
    scheduleSharedRecordsRevalidation(supabase, user.id, affectedIds);
    return { records: remainingPairRecords, removedIds: [id] };
  } catch (error) {
    return toErrorState(error, "記録の削除に失敗しました。");
  }
}

export async function uploadRecordImage(
  formData: FormData,
): Promise<RecordImageUploadResult> {
  const { supabase, user } = await requireUser();
  const file = getUploadedImageFile(formData);

  if (!file) {
    return { error: "画像ファイルを選択してください。" };
  }

  const validation = validateRecordImageFile(file);
  if (!validation.ok) {
    return { error: validation.error };
  }

  const uploadFolder = await resolveImageUploadFolder(supabase, user.id);
  const objectPath = `${uploadFolder}/${randomUUID()}.webp`;
  let uploaded = false;

  try {
    const sharp = (await import("sharp")).default;
    const buffer = Buffer.from(await file.arrayBuffer());
    const processed = await sharp(buffer)
      .rotate()
      .resize(1200, 1200, { fit: "inside", withoutEnlargement: true })
      .webp({ quality: 82 })
      .toBuffer();

    const { error: uploadError } = await supabase.storage
      .from(RECORD_IMAGES_BUCKET)
      .upload(objectPath, processed, {
        contentType: "image/webp",
        upsert: false,
      });

    if (uploadError) {
      console.error("uploadRecordImage storage error:", uploadError);
      return { error: "画像のアップロードに失敗しました。" };
    }
    uploaded = true;

    const { data: signedData } = await supabase.storage
      .from(RECORD_IMAGES_BUCKET)
      .createSignedUrl(objectPath, RECORD_IMAGE_SIGN_EXPIRES_SEC);

    return {
      imagePath: objectPath,
      previewUrl: signedData?.signedUrl,
    };
  } catch (error) {
    if (uploaded) {
      await supabase.storage.from(RECORD_IMAGES_BUCKET).remove([objectPath]);
    }
    console.error("uploadRecordImage error:", error);
    return { error: "画像の処理に失敗しました。" };
  }
}

export async function discardUploadedRecordImage(
  imagePath: string,
): Promise<void> {
  const { supabase, user } = await requireUser();
  const allowedFolders = await getOwnedImageFolders(supabase, user.id);
  await deleteStoredRecordImage(supabase, allowedFolders, imagePath);
}
