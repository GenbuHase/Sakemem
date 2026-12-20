const STORAGE_KEY = "sakemem:dismissed-announcements";
const CHANGE_EVENT = "sakemem:announcements-changed";

export function getDismissedAnnouncementIds(): string[] {
  if (typeof window === "undefined") {
    return [];
  }

  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return [];
    }

    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }

    return parsed.filter((value): value is string => typeof value === "string");
  } catch {
    return [];
  }
}

export function dismissAnnouncement(id: string): void {
  const ids = new Set(getDismissedAnnouncementIds());
  ids.add(id);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([...ids]));
  } catch {
    // プライベートブラウズや容量超過時は保存をスキップする
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function subscribeDismissedAnnouncements(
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
