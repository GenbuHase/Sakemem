"use client";

import { useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import {
  buildShareText,
  getPairPartnerNames,
} from "@/lib/sharing/build-share-text";
import { buildRecordShareUrl } from "@/lib/sharing/build-share-url";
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
  const { copied: textCopied, copy: copyText } = useCopyFeedback();
  const { copied: urlCopied, copy: copyUrl } = useCopyFeedback();
  const canNativeShare = useSyncExternalStore(
    subscribeNoop,
    getCanNativeShareSnapshot,
    getServerSnapshot,
  );
  const shareUrl = buildRecordShareUrl(username, record.id);
  const shareText = buildShareText({
    record,
    username,
    pairPartnerNames: getPairPartnerNames(pairRecords, record),
  });

  function shareOnX() {
    const url = `https://x.com/intent/tweet?text=${encodeURIComponent(shareText)}`;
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
        Xで投稿
      </Button>
      <Button
        type="button"
        variant="secondary"
        size="sm"
        onClick={() => void copyUrl(shareUrl)}
      >
        {urlCopied ? "URLをコピーしました" : "URLをコピー"}
      </Button>
      <Button
        type="button"
        variant="secondary"
        size="sm"
        onClick={() => void copyText(shareText)}
      >
        {textCopied ? "コピーしました" : "共有文をコピー"}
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
