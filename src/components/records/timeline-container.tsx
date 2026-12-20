"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { RecordFiltersForm } from "@/components/records/record-filters";
import { RecordStats } from "@/components/records/record-stats";
import { Timeline } from "@/components/records/timeline";
import { Button } from "@/components/ui/button";
import { FormMessage } from "@/components/ui/form-message";
import {
  filterRecords,
  hasActiveFilters,
  type RecordFilters,
  type RecordKindFilter,
} from "@/lib/records/filter-records";
import { groupRecordsForTimeline } from "@/lib/records/group-timeline";
import { analyzeRecords, type RecordAnalysis } from "@/lib/records/analyze-records";
import { fetchOwnRecordStats } from "@/lib/records/repository";
import { createClient } from "@/lib/supabase/client";
import type { RecordCategory, SakememRecord } from "@/lib/types/record";

type TimelineContainerProps = {
  allRecords: SakememRecord[];
  initialFilters: RecordFilters;
  shareUsername?: string | null;
  hasMore?: boolean;
  loadingMore?: boolean;
  loadMoreError?: string | null;
  onLoadMore?: () => void;
};

function buildRecordsFilterUrl(filters: {
  query: string;
  kind: RecordKindFilter;
  category: RecordCategory | "";
}): string {
  const params = new URLSearchParams();
  if (filters.query) params.set("q", filters.query);
  if (filters.kind && filters.kind !== "all") params.set("kind", filters.kind);
  if (filters.category) params.set("category", filters.category);

  const queryString = params.toString();
  return queryString ? `/records?${queryString}` : "/records";
}

export function TimelineContainer({
  allRecords,
  initialFilters,
  shareUsername = null,
  hasMore = false,
  loadingMore = false,
  loadMoreError = null,
  onLoadMore,
}: TimelineContainerProps) {
  const [supabase] = useState(createClient);
  const [serverStats, setServerStats] = useState<RecordAnalysis | null>(null);
  const [query, setQuery] = useState(initialFilters.query ?? "");
  const [kind, setKind] = useState<RecordKindFilter>(
    initialFilters.kind ?? "all",
  );
  const [category, setCategory] = useState<RecordCategory | "">(
    initialFilters.category ?? "",
  );
  const [debouncedQuery, setDebouncedQuery] = useState(query);
  const lastSyncedUrlRef = useRef(
    buildRecordsFilterUrl({
      query: initialFilters.query ?? "",
      kind: initialFilters.kind ?? "all",
      category: initialFilters.category ?? "",
    }),
  );

  const incomingUrl = buildRecordsFilterUrl({
    query: initialFilters.query ?? "",
    kind: initialFilters.kind ?? "all",
    category: initialFilters.category ?? "",
  });

  // 検索キーワードのデバウンス処理（300ms）
  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedQuery(query);
    }, 300);

    return () => {
      clearTimeout(handler);
    };
  }, [query]);

  // 外部ナビゲーション（ヘッダーの「タイムライン」クリック等）で URL が変化した場合のみ state を同期
  useEffect(() => {
    if (incomingUrl === lastSyncedUrlRef.current) {
      return;
    }

    lastSyncedUrlRef.current = incomingUrl;
    const nextQuery = initialFilters.query ?? "";
    const nextKind = initialFilters.kind ?? "all";
    const nextCategory = initialFilters.category ?? "";
    const timer = window.setTimeout(() => {
      setQuery(nextQuery);
      setDebouncedQuery(nextQuery);
      setKind(nextKind);
      setCategory(nextCategory);
    }, 0);

    return () => window.clearTimeout(timer);
  }, [incomingUrl, initialFilters.category, initialFilters.kind, initialFilters.query]);

  // デバウンス後のフィルタ状態を URL クエリパラメータへ同期（同一 URL なら呼ばない）
  useEffect(() => {
    const newUrl = buildRecordsFilterUrl({
      query: debouncedQuery,
      kind,
      category,
    });

    const currentUrl = `${window.location.pathname}${window.location.search}`;
    if (currentUrl === newUrl) {
      lastSyncedUrlRef.current = newUrl;
      return;
    }

    lastSyncedUrlRef.current = newUrl;
    window.history.replaceState(null, "", newUrl);
  }, [debouncedQuery, kind, category]);

  // 51件以上ある場合はサーバー側 RPC から全期間の統計を取得する
  useEffect(() => {
    if (!hasMore) {
      return;
    }

    let active = true;
    void fetchOwnRecordStats(supabase)
      .then((stats) => {
        if (active && stats) {
          setServerStats(stats);
        }
      })
      .catch(() => undefined);

    return () => {
      active = false;
    };
  }, [allRecords.length, hasMore, supabase]);

  const activeFilters = useMemo<RecordFilters>(
    () => ({
      query: debouncedQuery,
      kind,
      category: category || undefined,
    }),
    [category, debouncedQuery, kind],
  );

  const { filteredRecords, entries, analysis, isFiltered } = useMemo(() => {
    const nextFilteredRecords = filterRecords(allRecords, activeFilters);
    return {
      filteredRecords: nextFilteredRecords,
      entries: groupRecordsForTimeline(nextFilteredRecords),
      analysis: analyzeRecords(nextFilteredRecords),
      isFiltered: hasActiveFilters(activeFilters),
    };
  }, [activeFilters, allRecords]);

  const displayAnalysis = !isFiltered && hasMore && serverStats ? serverStats : analysis;
  const isStatsPartial = hasMore && (isFiltered || !serverStats);

  const handleClear = () => {
    setQuery("");
    setDebouncedQuery("");
    setKind("all");
    setCategory("");
  };

  return (
    <div className="space-y-6">
      <RecordFiltersForm
        query={query}
        kind={kind}
        category={category}
        onQueryChange={setQuery}
        onKindChange={setKind}
        onCategoryChange={setCategory}
        onClear={handleClear}
      />

      <RecordStats analysis={displayAnalysis} isPartial={isStatsPartial} />

      {hasMore ? (
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-zinc-500">
          <p>
            {isFiltered
              ? `読み込み済みの${allRecords.length}件から検索しています。さらに過去記録を読み込むと検索対象が広がります。`
              : `${allRecords.length}件を読み込み済みです。さらに記録を読み込めます。`}
          </p>
          {isFiltered && onLoadMore ? (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={onLoadMore}
              disabled={loadingMore}
            >
              {loadingMore ? "読み込み中..." : "過去の記録も読み込む"}
            </Button>
          ) : null}
        </div>
      ) : null}

      {isFiltered ? (
        <p className="text-sm text-zinc-500">
          {filteredRecords.length}件の記録が見つかりました
        </p>
      ) : null}

      <Timeline
        entries={entries}
        filtered={isFiltered}
        shareUsername={shareUsername}
      />

      {loadMoreError ? (
        <FormMessage variant="error">{loadMoreError}</FormMessage>
      ) : null}

      {hasMore && onLoadMore ? (
        <div className="flex justify-center pt-2">
          <Button
            type="button"
            variant="secondary"
            onClick={onLoadMore}
            disabled={loadingMore}
          >
            {loadingMore ? "読み込み中..." : loadMoreError ? "もう一度読み込む" : "さらに読み込む"}
          </Button>
        </div>
      ) : allRecords.length > 0 ? (
        <p className="text-center text-sm text-zinc-500">
          すべての記録を読み込みました
        </p>
      ) : null}
    </div>
  );
}
