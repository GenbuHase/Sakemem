"use client";

import { useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import {
  buildShareText,
  getPairFoodNames,
} from "@/lib/sharing/build-share-text";
import type { SakememRecord } from "@/lib/types/record";
import { useCopyFeedback } from "@/lib/utils/use-copy-feedback";

type ShareButtonProps = {
  record: SakememRecord;
  username: string;
  pairRecords?: SakememRecord[];
};

const subscribeNoop = () => () => {};
const getCanNativeShareSnapshot = () =>
  typeof navigator !== "undefined" && typeof navigator.share === "function";
const getServerSnapshot = () => false;

export function ShareButton({
  record,
  username,
  pairRecords = [],
}: ShareButtonProps) {
  const { copied, copy } = useCopyFeedback();
  const canNativeShare = useSyncExternalStore(
    subscribeNoop,
    getCanNativeShareSnapshot,
    getServerSnapshot,
  );
  const shareText = buildShareText({
    record,
    username,
    pairFoodNames: getPairFoodNames(pairRecords),
  });

  function shareOnX() {
    const url = `https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText)}`;
    window.open(url, "_blank", "noopener,noreferrer");
  }

  async function nativeShare() {
    if (!navigator.share) return;
    try {
      await navigator.share({
        title: record.name,
        text: shareText,
      });
    } catch {
      // ユーザーによるキャンセル（AbortError）等は無視する
    }
  }

  return (
    <div className="flex flex-wrap gap-2">
      <Button type="button" variant="secondary" size="sm" onClick={shareOnX}>
        Twitterに投稿
      </Button>
      <Button
        type="button"
        variant="secondary"
        size="sm"
        onClick={() => void copy(shareText)}
      >
        {copied ? "コピーしました" : "共有文をコピー"}
      </Button>
      {canNativeShare ? (
        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={() => void nativeShare()}
        >
          共有…
        </Button>
      ) : null}
    </div>
  );
}
