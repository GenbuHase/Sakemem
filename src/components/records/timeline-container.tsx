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
import { signRecordImageUrls } from "@/lib/records/record-image";
import {
  fetchOwnRecordStats,
  searchOwnRecords,
  type ServerSearchResult,
} from "@/lib/records/repository";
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
  const [imageUrls, setImageUrls] = useState<Record<string, string>>({});
  const imageUrlsRef = useRef<Record<string, string>>({});
  const [serverStats, setServerStats] = useState<RecordAnalysis | null>(null);
  const [serverSearch, setServerSearch] = useState<{
    key: string;
    result: ServerSearchResult;
  } | null>(null);
  const [serverSearching, setServerSearching] = useState(false);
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
  const currentFilterUrl = buildRecordsFilterUrl({
    query: debouncedQuery,
    kind,
    category,
  });

  useEffect(() => {
    const currentUrl = `${window.location.pathname}${window.location.search}`;
    if (currentUrl === currentFilterUrl) {
      lastSyncedUrlRef.current = currentFilterUrl;
      return;
    }

    lastSyncedUrlRef.current = currentFilterUrl;
    window.history.replaceState(null, "", currentFilterUrl);
  }, [currentFilterUrl]);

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
  const isFiltered = hasActiveFilters(activeFilters);

  // 51件以上ある場合のフィルタ検索はサーバー側 RPC を優先利用
  useEffect(() => {
    if (!hasMore || !isFiltered) {
      return;
    }

    let active = true;
    const timer = window.setTimeout(() => {
      setServerSearching(true);
      void searchOwnRecords(supabase, activeFilters)
        .then((result) => {
          if (!active) return;
          setServerSearch(result ? { key: currentFilterUrl, result } : null);
        })
        .catch(() => {
          if (active) {
            setServerSearch(null);
          }
        })
        .finally(() => {
          if (active) {
            setServerSearching(false);
          }
        });
    }, 0);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [activeFilters, currentFilterUrl, hasMore, isFiltered, supabase]);

  const matchedServerSearch =
    hasMore && isFiltered && serverSearch?.key === currentFilterUrl
      ? serverSearch.result
      : null;

  const { filteredRecords, entries, analysis } = useMemo(() => {
    const nextFilteredRecords = matchedServerSearch
      ? matchedServerSearch.records
      : filterRecords(allRecords, activeFilters);
    return {
      filteredRecords: nextFilteredRecords,
      entries: groupRecordsForTimeline(nextFilteredRecords),
      analysis: analyzeRecords(nextFilteredRecords),
    };
  }, [activeFilters, allRecords, matchedServerSearch]);

  // 表示対象の記録画像パスをバッチで署名 URL 化（既に取得済みのパスは再利用）
  useEffect(() => {
    const missingPaths = filteredRecords
      .map((record) => record.image_path)
      .filter(
        (path): path is string =>
          typeof path === "string" &&
          path.length > 0 &&
          !(path in imageUrlsRef.current),
      );
    if (missingPaths.length === 0) {
      return;
    }

    let active = true;
    void signRecordImageUrls(supabase, missingPaths)
      .then((signed) => {
        if (!active || Object.keys(signed).length === 0) return;
        const next = { ...imageUrlsRef.current, ...signed };
        imageUrlsRef.current = next;
        setImageUrls(next);
      })
      .catch(() => undefined);

    return () => {
      active = false;
    };
  }, [filteredRecords, supabase]);

  const displayAnalysis = !isFiltered && hasMore && serverStats ? serverStats : analysis;
  const isStatsPartial =
    hasMore && (isFiltered ? !matchedServerSearch : !serverStats);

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

      {hasMore && !isFiltered ? (
        <p className="text-sm text-zinc-500">
          {allRecords.length}件を読み込み済みです。さらに記録を読み込めます。
        </p>
      ) : null}

      {hasMore && isFiltered && !matchedServerSearch ? (
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-zinc-500">
          <p>
            {serverSearching
              ? "全記録を検索中..."
              : `読み込み済みの${allRecords.length}件から検索しています。さらに過去記録を読み込むと検索対象が広がります。`}
          </p>
          {onLoadMore && !serverSearching ? (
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
          {matchedServerSearch
            ? matchedServerSearch.totalCount > matchedServerSearch.records.length
              ? `全${matchedServerSearch.totalCount}件中、最新の${matchedServerSearch.records.length}件を表示しています`
              : `${matchedServerSearch.totalCount}件の記録が見つかりました`
            : `${filteredRecords.length}件の記録が見つかりました`}
        </p>
      ) : null}

      <Timeline
        entries={entries}
        filtered={isFiltered}
        shareUsername={shareUsername}
        imageUrls={imageUrls}
      />

      {loadMoreError ? (
        <FormMessage variant="error">{loadMoreError}</FormMessage>
      ) : null}

      {!isFiltered && hasMore && onLoadMore ? (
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
      ) : !isFiltered && allRecords.length > 0 ? (
        <p className="text-center text-sm text-zinc-500">
          すべての記録を読み込みました
        </p>
      ) : null}
    </div>
  );
}
