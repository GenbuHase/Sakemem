import { isFoodCategory } from "@/lib/constants/categories";
import type { SakememRecord } from "@/lib/types/record";
import { buildRecordShareUrl } from "./build-share-url";

type ShareTextInput = {
  record: SakememRecord;
  username: string;
  pairFoodNames?: string[];
  pairPartnerNames?: string[];
};

export function isShareableVisibility(
  visibility: SakememRecord["visibility"],
): boolean {
  return visibility === "unlisted" || visibility === "public";
}

/**
 * 共有文・OGP に安全に含められるペア相手の名前を返す。
 * - 自分自身を除外
 * - 非公開（private）の記録を除外
 * - お酒の共有時はおつまみ、おつまみの共有時はお酒を優先抽出
 */
export function getPairPartnerNames(
  pairRecords: SakememRecord[],
  mainRecord: Pick<SakememRecord, "id" | "category">,
): string[] {
  const mainIsFood = isFoodCategory(mainRecord.category);

  return pairRecords
    .filter(
      (candidate) =>
        candidate.id !== mainRecord.id &&
        isShareableVisibility(candidate.visibility) &&
        isFoodCategory(candidate.category) !== mainIsFood,
    )
    .map((candidate) => candidate.name);
}

export function buildShareText({
  record,
  username,
  pairFoodNames,
  pairPartnerNames,
}: ShareTextInput): string {
  const isFood = isFoodCategory(record.category);
  const lines: string[] = [isFood ? "今夜のおつまみ 🍽️" : "今夜の一杯 🍶"];

  const producerPart = !isFood && record.producer ? `（${record.producer}）` : "";
  const ratingPart =
    record.rating !== null ? `★${record.rating}` : "評価なし";
  lines.push(`${record.name}${producerPart} ${ratingPart}`);

  const partners = pairPartnerNames ?? pairFoodNames ?? [];
  if (partners.length > 0) {
    lines.push(`合わせて: ${partners.join("、")}`);
  }

  lines.push(buildRecordShareUrl(username, record.id));
  lines.push("#Sakemem");

  return lines.join("\n");
}

export function getPairFoodNames(records: SakememRecord[]): string[] {
  return records
    .filter(
      (record) =>
        isFoodCategory(record.category) &&
        isShareableVisibility(record.visibility),
    )
    .map((record) => record.name);
}
