import Link from "next/link";
import { Header } from "@/components/header";
import {
  BUTTON_BASE_CLASS,
  BUTTON_SIZE_CLASS,
  BUTTON_VARIANT_CLASS,
  cx,
} from "@/components/ui/styles";

export default function NotFound() {
  return (
    <>
      <Header />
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
          <Link
            href="/records"
            className={cx(
              BUTTON_BASE_CLASS,
              BUTTON_VARIANT_CLASS.secondary,
              BUTTON_SIZE_CLASS.md,
            )}
          >
            タイムラインへ
          </Link>
        </div>
      </main>
    </>
  );
}
