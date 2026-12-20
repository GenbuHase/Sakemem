/** RPC 戻り値の表示用変換。get_shared_* は SQL 側でも place をマスクするが、二重適用しても害はない。 */
import type { SakememRecord, RecordVisibility } from "@/lib/types/record";

export type SharedRecord = {
  id: string;
  pair_id: string | null;
  date: string;
  category: SakememRecord["category"];
  name: string;
  producer: string | null;
  style: string | null;
  sub_info: string | null;
  place: string | null;
  rating: number | null;
  flavor_metrics: SakememRecord["flavor_metrics"];
  comment: string | null;
  visibility: RecordVisibility;
  hide_place_when_shared: boolean;
  image_path?: string | null;
  profile_username: string;
  profile_display_name: string;
  profile_bio: string | null;
  profile_avatar_url: string | null;
};

export function sharedRecordToSakememRecord(
  record: SharedRecord,
  userId = "shared",
): SakememRecord {
  return {
    id: record.id,
    user_id: userId,
    pair_id: record.pair_id,
    created_at: "",
    date: record.date,
    category: record.category,
    name: record.name,
    producer: record.producer,
    style: record.style,
    sub_info: record.sub_info,
    place: record.hide_place_when_shared ? null : record.place,
    rating: record.rating,
    flavor_metrics: record.flavor_metrics ?? {},
    comment: record.comment,
    visibility: record.visibility,
    hide_place_when_shared: record.hide_place_when_shared,
    image_path: record.image_path ?? null,
  };
}

export function maskRecordPlace<T extends Pick<SakememRecord, "place" | "hide_place_when_shared">>(
  record: T,
): T {
  if (!record.hide_place_when_shared) {
    return record;
  }
  return { ...record, place: null };
}
