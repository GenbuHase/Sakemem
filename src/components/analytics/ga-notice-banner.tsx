"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import { cx } from "@/components/ui/styles";
import {
  getGaConsentStatus,
  setGaConsentStatus,
  subscribeGaNotice,
} from "@/lib/analytics/ga-notice-storage";

type GaNoticeBannerProps = {
  enabled: boolean;
};

export function GaNoticeBanner({ enabled }: GaNoticeBannerProps) {
  const consent = useSyncExternalStore(
    subscribeGaNotice,
    getGaConsentStatus,
    () => "denied" as const,
  );

  if (!enabled || consent !== "unset") {
    return null;
  }

  return (
    <div
      role="status"
      className={cx(
        "fixed inset-x-0 bottom-0 z-50 border-t border-zinc-200 bg-white/95 px-4 py-3 shadow-[0_-8px_24px_rgba(24,24,27,0.06)] backdrop-blur-sm",
        "pb-[max(0.75rem,env(safe-area-inset-bottom))]",
      )}
    >
      <div className="mx-auto flex max-w-3xl flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
        <p className="text-sm leading-relaxed text-zinc-700">
          利用状況の把握とサービス改善のため{" "}
          <a
            href="https://policies.google.com/privacy"
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-zinc-900 underline-offset-2 hover:underline"
          >
            Google Analytics
          </a>{" "}
          の使用にご同意いただけますか？詳細は
          <Link
            href="/privacy"
            className="font-medium text-zinc-900 underline-offset-2 hover:underline"
          >
            プライバシーポリシー
          </Link>
          をご確認ください。
        </p>
        <div className="flex shrink-0 items-center justify-end gap-2">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => setGaConsentStatus("denied")}
          >
            拒否する
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={() => setGaConsentStatus("granted")}
          >
            同意する
          </Button>
        </div>
      </div>
    </div>
  );
}
