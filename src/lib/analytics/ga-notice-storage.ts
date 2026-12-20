export type GaConsentStatus = "granted" | "denied" | "unset";

const STORAGE_KEY = "sakemem:ga-consent";
const LEGACY_STORAGE_KEY = "sakemem:ga-notice-dismissed";
const CHANGE_EVENT = "sakemem:ga-notice-changed";

export function getGaConsentStatus(): GaConsentStatus {
  if (typeof window === "undefined") {
    return "unset";
  }

  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored === "granted" || stored === "denied") {
      return stored;
    }
    // 旧バージョンの「閉じる」済みユーザーには再確認を促すため unset とみなす
    if (localStorage.getItem(LEGACY_STORAGE_KEY) === "1") {
      return "unset";
    }
    return "unset";
  } catch {
    return "unset";
  }
}

export function setGaConsentStatus(status: "granted" | "denied"): void {
  try {
    localStorage.setItem(STORAGE_KEY, status);
    localStorage.removeItem(LEGACY_STORAGE_KEY);
  } catch {
    // プライベートブラウズや容量超過時は保存をスキップする
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function isGaNoticeDismissed(): boolean {
  return getGaConsentStatus() !== "unset";
}

export function dismissGaNotice(): void {
  setGaConsentStatus("denied");
}

export function subscribeGaNotice(
  onStoreChange: () => void,
): () => void {
  const handleStorage = (event: StorageEvent) => {
    if (
      event.key !== null &&
      event.key !== STORAGE_KEY &&
      event.key !== LEGACY_STORAGE_KEY
    ) {
      return;
    }
    onStoreChange();
  };

  window.addEventListener(CHANGE_EVENT, onStoreChange);
  window.addEventListener("storage", handleStorage);
  return () => {
    window.removeEventListener(CHANGE_EVENT, onStoreChange);
    window.removeEventListener("storage", handleStorage);
  };
}
