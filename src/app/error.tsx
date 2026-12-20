"use client";

import Link from "next/link";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import {
  BUTTON_BASE_CLASS,
  BUTTON_SIZE_CLASS,
  BUTTON_VARIANT_CLASS,
  cx,
} from "@/components/ui/styles";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("App error boundary:", error);
  }, [error]);

  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center px-6 py-24 text-center">
      <h1 className="text-2xl font-semibold text-zinc-900">
        問題が発生しました
      </h1>
      <p className="mt-3 text-sm leading-relaxed text-zinc-600">
        ページの表示中に予期しないエラーが発生しました。時間をおいてもう一度お試しください。
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Button type="button" onClick={() => reset()}>
          もう一度試す
        </Button>
        <Link
          href="/"
          className={cx(
            BUTTON_BASE_CLASS,
            BUTTON_VARIANT_CLASS.secondary,
            BUTTON_SIZE_CLASS.md,
          )}
        >
          トップに戻る
        </Link>
      </div>
    </main>
  );
}
