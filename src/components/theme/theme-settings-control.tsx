"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import {
  getColorSchemePreference,
  setColorSchemePreference,
  subscribeColorScheme,
  type ColorSchemePreference,
} from "@/lib/theme/color-scheme";

const OPTIONS: { value: ColorSchemePreference; label: string }[] = [
  { value: "system", label: "システム" },
  { value: "light", label: "ライト" },
  { value: "dark", label: "ダーク" },
];

export function ThemeSettingsControl() {
  const preference = useSyncExternalStore(
    subscribeColorScheme,
    getColorSchemePreference,
    () => "system" as const,
  );
  const [systemScheme, setSystemScheme] = useState<"light" | "dark" | null>(null);

  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const update = () => setSystemScheme(media.matches ? "dark" : "light");
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="表示テーマ">
        {OPTIONS.map((option) => {
          const active = preference === option.value;
          const label =
            option.value === "system" && systemScheme
              ? `${option.label}（現在: ${systemScheme === "dark" ? "ダーク" : "ライト"}）`
              : option.label;
          return (
            <Button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={active}
              variant={active ? "primary" : "secondary"}
              size="sm"
              onClick={() => setColorSchemePreference(option.value)}
            >
              {label}
            </Button>
          );
        })}
      </div>
      <p className="text-xs text-zinc-500">
        既定は端末のライト / ダーク設定に自動追従します。
      </p>
    </div>
  );
}
