import Link from "next/link";
import {
  BUTTON_BASE_CLASS,
  BUTTON_SIZE_CLASS,
  BUTTON_VARIANT_CLASS,
  cx,
} from "@/components/ui/styles";

/**
 * ルート not-found は全ルートにバンドルされるため、
 * クライアントコンポーネント（AuthProvider / Header）に依存しない Server Component として保つ。
 */
export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-zinc-200 bg-white">
        <div className="mx-auto flex h-14 max-w-3xl items-center px-4 sm:px-6">
          <Link
            href="/"
            className="text-base font-semibold tracking-tight text-zinc-900"
          >
            Sakemem
          </Link>
        </div>
      </header>
      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center px-6 py-24 text-center">
        <p className="text-sm font-medium tracking-widest text-zinc-400">404</p>
        <h1 className="mt-2 text-2xl font-semibold text-zinc-900">
          ページが見つかりません
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-zinc-600">
          お探しのページは削除されたか、URL が変更された可能性があります。
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link
            href="/"
            className={cx(
              BUTTON_BASE_CLASS,
              BUTTON_VARIANT_CLASS.primary,
              BUTTON_SIZE_CLASS.md,
            )}
          >
            トップに戻る
          </Link>
        </div>
      </main>
    </div>
  );
}
