"use client";

import { Menu, X } from "lucide-react";
import Link from "next/link";
import { HeaderUserMenu } from "@/components/header-user-menu";
import { Button, LinkButton } from "@/components/ui/button";
import { cx, MOBILE_NAV_LINK_CLASS, NAV_LINK_CLASS } from "@/components/ui/styles";
import { useDisclosureMenu } from "@/lib/hooks/use-disclosure-menu";

type HeaderUserProfile = {
  displayName: string;
  username: string;
  avatarUrl: string | null;
};

type HeaderNavProps = {
  isLoggedIn: boolean;
  loading?: boolean;
  onSignOut: () => Promise<void>;
  signOutPending?: boolean;
  userProfile?: HeaderUserProfile | null;
};

export function HeaderNav({
  isLoggedIn,
  loading = false,
  onSignOut,
  signOutPending = false,
  userProfile,
}: HeaderNavProps) {
  const {
    menuId,
    triggerRef,
    isOpen: menuOpen,
    close: closeMenu,
    toggle: toggleMenu,
  } = useDisclosureMenu<HTMLButtonElement>();

  if (loading) {
    return (
      <div
        className="h-9 w-36 animate-pulse rounded-lg bg-zinc-100"
        aria-label="ナビゲーションを読み込んでいます"
      />
    );
  }

  if (!isLoggedIn) {
    return (
      <>
        <div className="hidden items-center gap-1.5 sm:flex sm:gap-2">
          <LinkButton
            href="/login"
            variant="secondary"
            size="sm"
            className="whitespace-nowrap"
          >
            ログイン
          </LinkButton>
          <LinkButton href="/signup" size="sm" className="whitespace-nowrap">
            新規登録
          </LinkButton>
        </div>

        <MobileMenu
          menuId={menuId}
          triggerRef={triggerRef}
          open={menuOpen}
          onClose={closeMenu}
          onToggle={toggleMenu}
        >
          <LinkButton
            href="/login"
            variant="secondary"
            size="sm"
            fullWidth
            className="whitespace-nowrap"
            onClick={closeMenu}
          >
            ログイン
          </LinkButton>
          <LinkButton
            href="/signup"
            size="sm"
            fullWidth
            className="whitespace-nowrap"
            onClick={closeMenu}
          >
            新規登録
          </LinkButton>
        </MobileMenu>
      </>
    );
  }

  return (
    <>
      <div className="hidden items-center gap-1.5 sm:flex sm:gap-2">
        <NavLink href="/records">タイムライン</NavLink>
        <LinkButton href="/records/new" size="sm" className="whitespace-nowrap">
          記録する
        </LinkButton>
        {userProfile ? (
          <HeaderUserMenu
            displayName={userProfile.displayName}
            username={userProfile.username}
            avatarUrl={userProfile.avatarUrl}
            onSignOut={onSignOut}
            signOutPending={signOutPending}
          />
        ) : (
          <>
            <NavLink href="/settings/profile">プロフィール設定</NavLink>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              className="whitespace-nowrap"
              disabled={signOutPending}
              onClick={() => void onSignOut()}
            >
              {signOutPending ? "ログアウト中..." : "ログアウト"}
            </Button>
          </>
        )}
      </div>

      <div className="flex items-center gap-1.5 sm:hidden">
        <LinkButton href="/records/new" size="sm" className="whitespace-nowrap">
          記録する
        </LinkButton>
        {userProfile ? (
          <HeaderUserMenu
            displayName={userProfile.displayName}
            username={userProfile.username}
            avatarUrl={userProfile.avatarUrl}
            onSignOut={onSignOut}
            signOutPending={signOutPending}
          />
        ) : null}
        <MobileMenu
          menuId={menuId}
          triggerRef={triggerRef}
          open={menuOpen}
          onClose={closeMenu}
          onToggle={toggleMenu}
        >
          <MobileNavLink href="/records" onNavigate={closeMenu}>
            タイムライン
          </MobileNavLink>
          {!userProfile ? (
            <>
              <MobileNavLink href="/settings/profile" onNavigate={closeMenu}>
                プロフィール設定
              </MobileNavLink>
              <MobileNavLink href="/settings/account" onNavigate={closeMenu}>
                アカウント設定
              </MobileNavLink>
            </>
          ) : null}
          <MobileNavLink href="/changelog" onNavigate={closeMenu}>
            更新情報
          </MobileNavLink>
          {!userProfile ? (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              fullWidth
              className="whitespace-nowrap"
              disabled={signOutPending}
              onClick={() => void onSignOut()}
            >
              {signOutPending ? "ログアウト中..." : "ログアウト"}
            </Button>
          ) : null}
        </MobileMenu>
      </div>
    </>
  );
}

function MobileMenu({
  menuId,
  triggerRef,
  open,
  onClose,
  onToggle,
  children,
}: {
  menuId: string;
  triggerRef: React.RefObject<HTMLButtonElement | null>;
  open: boolean;
  onClose: () => void;
  onToggle: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="relative sm:hidden">
      <button
        ref={triggerRef}
        type="button"
        className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-zinc-700 transition hover:bg-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-300"
        aria-expanded={open}
        aria-controls={menuId}
        aria-label={open ? "メニューを閉じる" : "メニューを開く"}
        onClick={onToggle}
      >
        {open ? (
          <X className="h-5 w-5" aria-hidden="true" />
        ) : (
          <Menu className="h-5 w-5" aria-hidden="true" />
        )}
      </button>

      {open ? (
        <>
          <div
            aria-hidden="true"
            className="fixed inset-0 top-14 z-40"
            onClick={onClose}
          />
          <div
            id={menuId}
            className="absolute right-0 z-50 mt-2 w-52 rounded-xl border border-zinc-200 bg-white p-2 shadow-lg"
          >
            <div className="flex flex-col gap-1">{children}</div>
          </div>
        </>
      ) : null}
    </div>
  );
}

function NavLink({
  href,
  children,
}: {
  href: string;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      className={cx(
        NAV_LINK_CLASS,
        "whitespace-nowrap text-zinc-600 hover:bg-zinc-50 hover:text-zinc-900",
      )}
    >
      {children}
    </Link>
  );
}

function MobileNavLink({
  href,
  onNavigate,
  children,
}: {
  href: string;
  onNavigate: () => void;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      onClick={onNavigate}
      className={cx(
        MOBILE_NAV_LINK_CLASS,
        "text-zinc-700 hover:bg-zinc-50 hover:text-zinc-900",
      )}
    >
      {children}
    </Link>
  );
}
