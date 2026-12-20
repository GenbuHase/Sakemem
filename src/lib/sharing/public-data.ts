import "server-only";

import { cache } from "react";
import { signRecordImageUrls } from "@/lib/records/record-image";
import { getPublicClient } from "@/lib/supabase/public";
import { isUuid } from "@/lib/utils/is-uuid";
import {
  fetchPublicProfile,
  fetchPublicProfileRecordCount,
  fetchPublicProfileRecords,
  PUBLIC_PROFILE_RECORDS_PAGE_SIZE,
  fetchSharedPairRecords,
  fetchSharedRecord,
} from "./fetch-shared";

export const getPublicProfileSummary = cache(async (username: string) => {
  const supabase = getPublicClient();
  const [profile, totalRecords] = await Promise.all([
    fetchPublicProfile(supabase, username),
    fetchPublicProfileRecordCount(supabase, username),
  ]);

  return { profile, totalRecords };
});

export const getPublicProfilePageData = cache(async (
  username: string,
  page = 1,
) => {
  const supabase = getPublicClient();
  const safePage = Number.isInteger(page) && page > 0 ? page : 1;
  const [profile, pageRecords, totalRecords] = await Promise.all([
    fetchPublicProfile(supabase, username),
    fetchPublicProfileRecords(supabase, username, {
      offset: (safePage - 1) * PUBLIC_PROFILE_RECORDS_PAGE_SIZE,
    }),
    fetchPublicProfileRecordCount(supabase, username),
  ]);

  // ページ境界で分断されたペアの相方（public のみ）を補完する
  const byId = new Map(pageRecords.map((record) => [record.id, record]));
  const pairIds = [
    ...new Set(
      pageRecords
        .map((record) => record.pair_id)
        .filter((pairId): pairId is string => pairId !== null),
    ),
  ];
  if (
    pairIds.length > 0 &&
    (pageRecords.length === PUBLIC_PROFILE_RECORDS_PAGE_SIZE || safePage > 1)
  ) {
    const firstByPair = new Map<string, string>();
    for (const record of pageRecords) {
      if (record.pair_id && !firstByPair.has(record.pair_id)) {
        firstByPair.set(record.pair_id, record.id);
      }
    }
    const partnerGroups = await Promise.all(
      [...firstByPair.entries()].map(([pairId, excludeId]) =>
        fetchSharedPairRecords(supabase, username, pairId, excludeId).catch(
          () => [],
        ),
      ),
    );
    for (const group of partnerGroups) {
      for (const partner of group) {
        if (partner.visibility === "public" && !byId.has(partner.id)) {
          byId.set(partner.id, partner);
        }
      }
    }
  }

  const records = [...byId.values()];
  const imageUrls = await signRecordImageUrls(
    supabase,
    records.map((record) => record.image_path),
  );

  return {
    profile,
    records,
    imageUrls,
    totalRecords,
    page: safePage,
    hasMore: safePage * PUBLIC_PROFILE_RECORDS_PAGE_SIZE < totalRecords,
  };
});

export const getSharedRecordPageData = cache(
  async (username: string, recordId: string) => {
    if (!isUuid(recordId)) {
      return { record: null, pairRecords: [], imageUrls: {} };
    }

    const supabase = getPublicClient();
    const record = await fetchSharedRecord(supabase, username, recordId);
    if (!record) {
      return { record: null, pairRecords: [], imageUrls: {} };
    }

    const pairRecords = record.pair_id
      ? await fetchSharedPairRecords(
          supabase,
          username,
          record.pair_id,
          record.id,
        )
      : [];

    const imageUrls = await signRecordImageUrls(supabase, [
      record.image_path,
      ...pairRecords.map((item) => item.image_path),
    ]);

    return { record, pairRecords, imageUrls };
  },
);
