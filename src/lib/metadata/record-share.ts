import type { SharedRecord } from "@/lib/sharing/mask-record";
import { getPairPartnerNames } from "@/lib/sharing/build-share-text";
import type { SakememRecord } from "@/lib/types/record";
import { siteName, truncateMetaText } from "./site";

export function buildRecordShareTitle(record: Pick<SakememRecord, "name" | "rating">): string {
  const rating =
    record.rating !== null ? `★${record.rating}` : "—";
  return `${record.name} ${rating} | ${siteName}`;
}

export function buildRecordShareDescription(
  record: Pick<SakememRecord, "id" | "category" | "producer" | "comment">,
  pairRecords: SakememRecord[] = [],
): string {
  const parts: string[] = [];

  if (record.producer) {
    parts.push(record.producer);
  }

  const partnerNames = getPairPartnerNames(pairRecords, record);
  if (partnerNames.length > 0) {
    parts.push(`合わせて: ${partnerNames.join("、")}`);
  }

  if (record.comment) {
    parts.push(record.comment);
  }

  return truncateMetaText(parts.join(" · ") || "晩酌の記録", 120);
}

export function buildRecordShareMetadataInput(
  record: SharedRecord,
  pairRecords: SakememRecord[] = [],
) {
  const sakemem = {
    id: record.id,
    category: record.category,
    name: record.name,
    rating: record.rating,
    producer: record.producer,
    comment: record.comment,
  };

  return {
    title: buildRecordShareTitle(sakemem),
    description: buildRecordShareDescription(sakemem, pairRecords),
    path: `/@${record.profile_username}/${record.id}`,
    robots:
      record.visibility === "public"
        ? ({ index: true, follow: true } as const)
        : ({ index: false, follow: false } as const),
  };
}
