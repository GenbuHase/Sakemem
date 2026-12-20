"use client";

import { useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import {
  getGaConsentStatus,
  setGaConsentStatus,
  subscribeGaNotice,
} from "@/lib/analytics/ga-notice-storage";

export function GaConsentControl() {
  const consent = useSyncExternalStore(
    subscribeGaNotice,
    getGaConsentStatus,
    () => "unset" as const,
  );

  const label =
    consent === "granted"
      ? "同意済み（計測有効）"
      : consent === "denied"
        ? "拒否済み（計測無効）"
        : "未選択（計測無効）";

  return (
    <div className="mt-3 rounded-lg border border-zinc-200 bg-zinc-50 p-4">
      <p className="text-sm text-zinc-700">
        現在の Google Analytics 計測設定:{" "}
        <span className="font-medium text-zinc-900">{label}</span>
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button
          type="button"
          variant={consent === "granted" ? "primary" : "secondary"}
          size="sm"
          onClick={() => setGaConsentStatus("granted")}
        >
          同意する
        </Button>
        <Button
          type="button"
          variant={consent === "denied" ? "primary" : "secondary"}
          size="sm"
          onClick={() => setGaConsentStatus("denied")}
        >
          拒否する
        </Button>
      </div>
    </div>
  );
}
