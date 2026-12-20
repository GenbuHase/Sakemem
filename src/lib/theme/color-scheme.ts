export type ColorSchemePreference = "system" | "light" | "dark";

const STORAGE_KEY = "color-scheme";
const CHANGE_EVENT = "sakemem:color-scheme-changed";

export function getColorSchemePreference(): ColorSchemePreference {
  if (typeof window === "undefined") {
    return "system";
  }

  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw === "light" || raw === "dark") {
      return raw;
    }
    return "system";
  } catch {
    return "system";
  }
}

export function applyColorSchemeMeta(preference: ColorSchemePreference): void {
  if (typeof document === "undefined") {
    return;
  }

  const meta = document.querySelector<HTMLMetaElement>(
    'meta[name="color-scheme"]',
  );
  if (meta) {
    meta.content = preference === "system" ? "light dark" : preference;
  }
}

export function setColorSchemePreference(
  preference: ColorSchemePreference,
): void {
  try {
    if (preference === "system") {
      localStorage.removeItem(STORAGE_KEY);
    } else {
      localStorage.setItem(STORAGE_KEY, preference);
    }
  } catch {
    // ストレージ不可環境でもページ内反映は継続する
  }

  applyColorSchemeMeta(preference);
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function subscribeColorScheme(onStoreChange: () => void): () => void {
  const handleStorage = (event: StorageEvent) => {
    if (event.key !== null && event.key !== STORAGE_KEY) return;
    applyColorSchemeMeta(getColorSchemePreference());
    onStoreChange();
  };

  window.addEventListener(CHANGE_EVENT, onStoreChange);
  window.addEventListener("storage", handleStorage);
  return () => {
    window.removeEventListener(CHANGE_EVENT, onStoreChange);
    window.removeEventListener("storage", handleStorage);
  };
}
