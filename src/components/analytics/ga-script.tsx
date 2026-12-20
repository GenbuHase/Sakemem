"use client";

import { GoogleAnalytics } from "@next/third-parties/google";
import { useSyncExternalStore } from "react";
import {
  getGaConsentStatus,
  subscribeGaNotice,
} from "@/lib/analytics/ga-notice-storage";

type GaScriptProps = {
  gaId: string;
};

/** ユーザーが同意した場合のみ Google Analytics スクリプトを読み込む */
export function GaScript({ gaId }: GaScriptProps) {
  const consent = useSyncExternalStore(
    subscribeGaNotice,
    getGaConsentStatus,
    () => "unset" as const,
  );

  if (consent !== "granted") {
    return null;
  }

  return <GoogleAnalytics gaId={gaId} />;
}
