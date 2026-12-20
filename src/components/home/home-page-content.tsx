"use client";

import { useAuth } from "@/components/providers/auth-provider";
import { LinkButton } from "@/components/ui/button";

const FEATURES = [
  {
    title: "お酒とおつまみをペアで記録",
    description:
      "カテゴリに応じて味の評価軸が切り替わり、日本酒は「さけのわ」の銘柄データから候補を選べます。",
  },
  {
    title: "振り返りと分析",
    description:
      "タイムラインをキーワード・カテゴリで絞り込み、お酒ごとの件数や平均評価を確認できます。",
  },
  {
    title: "安心の公開範囲コントロール",
    description:
      "既定はすべて非公開。公開したい記録だけを選んで、場所を隠したままリンク共有できます。",
  },
];

export function HomePageContent() {
  const { status } = useAuth();

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col items-center justify-center px-4 py-16 sm:px-6 sm:py-24">
      <section className="w-full max-w-md text-center">
        <p className="text-sm font-medium tracking-widest text-zinc-500 uppercase">
          Sakemem
        </p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight text-zinc-900 sm:text-4xl">
          晩酌の記録を、ミニマルに。
        </h1>
        <p className="mt-4 text-base leading-7 text-zinc-600">
          お酒とおつまみをペアで記録し、あとから振り返るライフログアプリです。
        </p>

        <div className="mt-8 flex min-h-14 flex-col items-stretch gap-3 sm:flex-row sm:items-center sm:justify-center">
          {status === "loading" ? (
            <>
              <div className="h-12 flex-1 animate-pulse rounded-lg bg-zinc-200" />
              <div className="h-12 flex-1 animate-pulse rounded-lg bg-zinc-100" />
            </>
          ) : status === "authenticated" ? (
            <>
              <LinkButton href="/records" size="lg">
                タイムラインを見る
              </LinkButton>
              <LinkButton href="/records/new" variant="secondary" size="lg">
                記録する
              </LinkButton>
            </>
          ) : (
            <>
              <LinkButton href="/login" variant="secondary" size="lg">
                ログイン
              </LinkButton>
              <LinkButton href="/signup" size="lg">
                新規登録
              </LinkButton>
            </>
          )}
        </div>
      </section>

      <section
        aria-label="主な機能"
        className="mt-16 grid w-full gap-4 sm:grid-cols-3"
      >
        {FEATURES.map((feature) => (
          <div
            key={feature.title}
            className="rounded-xl border border-zinc-200 bg-white p-5"
          >
            <h2 className="text-sm font-semibold text-zinc-900">
              {feature.title}
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-zinc-600">
              {feature.description}
            </p>
          </div>
        ))}
      </section>
    </main>
  );
}
