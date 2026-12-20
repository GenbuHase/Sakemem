"use client";

import { useEffect } from "react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Global error boundary:", error);
  }, [error]);

  return (
    <html lang="ja">
      <body className="flex min-h-screen flex-col items-center justify-center bg-zinc-50 px-6 py-24 text-center font-sans text-zinc-900">
        <h1 className="text-2xl font-semibold">問題が発生しました</h1>
        <p className="mt-3 max-w-md text-sm leading-relaxed text-zinc-600">
          アプリの読み込み中にエラーが発生しました。再読み込みしても解決しない場合は、時間をおいてお試しください。
        </p>
        <button
          type="button"
          onClick={() => reset()}
          className="mt-8 rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-zinc-800"
        >
          もう一度試す
        </button>
      </body>
    </html>
  );
}
