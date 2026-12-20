"use client";

import { usePathname } from "next/navigation";
import { useCallback, useEffect, useId, useRef, useState } from "react";

type MenuState = {
  open: boolean;
  pathname: string;
};

/**
 * ルート遷移時に自動閉鎖し、Escape キー閉鎖時にトリガー要素へフォーカスを戻す
 * 開閉メニュー用の共通フック。
 */
export function useDisclosureMenu<T extends HTMLElement = HTMLButtonElement>() {
  const pathname = usePathname();
  const menuId = useId();
  const triggerRef = useRef<T>(null);
  const [menuState, setMenuState] = useState<MenuState>({
    open: false,
    pathname,
  });

  const isOpen = menuState.open && menuState.pathname === pathname;

  const close = useCallback(() => {
    setMenuState({ open: false, pathname });
  }, [pathname]);

  const toggle = useCallback(() => {
    setMenuState((current) => {
      const currentlyOpen = current.open && current.pathname === pathname;
      return { open: !currentlyOpen, pathname };
    });
  }, [pathname]);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMenuState({ open: false, pathname });
        triggerRef.current?.focus();
      }
    };

    document.addEventListener("keydown", handleEscape);
    return () => document.removeEventListener("keydown", handleEscape);
  }, [isOpen, pathname]);

  return { menuId, triggerRef, isOpen, close, toggle };
}
