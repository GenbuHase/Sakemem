const STORAGE_KEY = "sakemem:ga-notice-dismissed";
const CHANGE_EVENT = "sakemem:ga-notice-changed";

export function isGaNoticeDismissed(): boolean {
  if (typeof window === "undefined") {
    return false;
  }

  try {
    return localStorage.getItem(STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

export function dismissGaNotice(): void {
  try {
    localStorage.setItem(STORAGE_KEY, "1");
  } catch {
    // プライベートブラウズや容量超過時は保存をスキップする
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function subscribeGaNotice(
  onStoreChange: () => void,
): () => void {
  const handleStorage = (event: StorageEvent) => {
    if (event.key !== null && event.key !== STORAGE_KEY) return;
    onStoreChange();
  };

  window.addEventListener(CHANGE_EVENT, onStoreChange);
  window.addEventListener("storage", handleStorage);
  return () => {
    window.removeEventListener(CHANGE_EVENT, onStoreChange);
    window.removeEventListener("storage", handleStorage);
  };
}
