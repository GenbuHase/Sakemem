"use client";

import Link from "next/link";
import { ProfileAvatar } from "@/components/profiles/profile-avatar";
import { cx } from "@/components/ui/styles";
import { useDisclosureMenu } from "@/lib/hooks/use-disclosure-menu";

type HeaderUserMenuProps = {
  displayName: string;
  username: string;
  avatarUrl: string | null;
  onSignOut: () => Promise<void>;
  signOutPending?: boolean;
};

const MENU_ITEM_CLASS =
  "block w-full rounded-lg px-3 py-2 text-left text-sm font-medium text-zinc-700 transition hover:bg-zinc-50 hover:text-zinc-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-300";

export function HeaderUserMenu({
  displayName,
  username,
  avatarUrl,
  onSignOut,
  signOutPending = false,
}: HeaderUserMenuProps) {
  const {
    menuId,
    triggerRef,
    isOpen: menuOpen,
    close: closeMenu,
    toggle: toggleMenu,
  } = useDisclosureMenu<HTMLButtonElement>();

  return (
    <div className="relative">
      <button
        ref={triggerRef}
        type="button"
        className="inline-flex rounded-full ring-offset-2 transition hover:ring-2 hover:ring-zinc-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-300"
        aria-expanded={menuOpen}
        aria-controls={menuId}
        aria-label={`${displayName} のアカウントメニュー`}
        onClick={toggleMenu}
      >
        <ProfileAvatar
          displayName={displayName}
          avatarUrl={avatarUrl}
          size="sm"
        />
      </button>

      {menuOpen ? (
        <>
          <div
            aria-hidden="true"
            className="fixed inset-0 top-14 z-40"
            onClick={closeMenu}
          />
          <div
            id={menuId}
            aria-label="アカウントメニュー"
            className="absolute right-0 z-50 mt-2 w-56 rounded-xl border border-zinc-200 bg-white p-2 shadow-lg"
          >
            <div className="border-b border-zinc-100 px-3 py-2.5">
              <p className="truncate text-sm font-medium text-zinc-900">
                {displayName}
              </p>
              <p className="truncate text-xs text-zinc-500">@{username}</p>
            </div>
            <div className="py-1">
              <Link
                href={`/@${encodeURIComponent(username)}`}
                className={MENU_ITEM_CLASS}
                onClick={closeMenu}
              >
                公開プロフィールを見る
              </Link>
              <Link
                href="/settings/profile"
                className={MENU_ITEM_CLASS}
                onClick={closeMenu}
              >
                プロフィール設定
              </Link>
              <Link
                href="/settings/account"
                className={MENU_ITEM_CLASS}
                onClick={closeMenu}
              >
                アカウント設定
              </Link>
              <Link
                href="/changelog"
                className={MENU_ITEM_CLASS}
                onClick={closeMenu}
              >
                更新情報
              </Link>
            </div>
            <div className="border-t border-zinc-100 pt-1">
              <button
                type="button"
                className={cx(MENU_ITEM_CLASS, "text-zinc-600")}
                disabled={signOutPending}
                onClick={() => {
                  closeMenu();
                  void onSignOut();
                }}
              >
                {signOutPending ? "ログアウト中..." : "ログアウト"}
              </button>
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}
