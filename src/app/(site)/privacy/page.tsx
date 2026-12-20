import type { Metadata } from "next";
import Link from "next/link";
import { GaConsentControl } from "@/components/analytics/ga-consent-control";
import { OperatorContactSection } from "@/components/legal/operator-contact-section";
import { PageHeader } from "@/components/ui/page-header";

export const metadata: Metadata = {
  title: "プライバシーポリシー",
};

export default function PrivacyPage() {
  const gaEnabled = Boolean(process.env.NEXT_PUBLIC_GA_ID);

  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-8 sm:px-6 sm:py-10">
      <PageHeader
        backHref="/"
        backLabel="トップに戻る"
        title="プライバシーポリシー"
        description="最終更新日: 2026年12月20日"
      />

      <div className="space-y-6 text-sm leading-relaxed text-zinc-700">
        <section className="space-y-2">
          <h2 className="text-base font-semibold text-zinc-900">1. 取得する情報</h2>
          <ul className="list-disc space-y-1 pl-5">
            <li>認証情報（メールアドレス、暗号化されたパスワード）</li>
            <li>プロフィール情報（ユーザー名、表示名、自己紹介、プロフィール画像）</li>
            <li>晩酌の記録データ（日付、カテゴリ、銘柄名、蔵元・メーカー、種類、補助情報、場所、評価、味の評価、メモ、公開範囲設定）</li>
          </ul>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-semibold text-zinc-900">2. 利用目的</h2>
          <p>
            取得した情報は、本サービスの提供・認証・公開プロフィール/共有機能の実現、データの保全、およびサービス改善のために利用します。メールアドレスは公開ページには表示しません。
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-semibold text-zinc-900">3. 外部サービスの利用</h2>
          <ul className="list-disc space-y-1 pl-5">
            <li>Supabase（データベース・認証・画像ストレージ）</li>
            <li>さけのわ API（日本酒入力時の銘柄・蔵元サジェスト）</li>
            <li>
              Google Analytics（アクセス解析。利用者が同意した場合にのみ計測スクリプトを読み込みます）
            </li>
          </ul>
          {gaEnabled ? <GaConsentControl /> : null}
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-semibold text-zinc-900">4. 場所情報の保護</h2>
          <p>
            記録の共有時、既定では「場所を共有しない」設定が有効になっています。利用者は記録ごとに公開範囲および場所の共有可否を変更できます。
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-semibold text-zinc-900">5. データのエクスポートと削除</h2>
          <p>
            利用者はログイン後のアカウント設定画面から、自身の記録を JSON / CSV 形式でエクスポートできます。また、アカウント削除を実行すると、プロフィール・記録・画像データが削除されます。
          </p>
        </section>

        <OperatorContactSection sectionNumber={6} />

        <p className="border-t border-zinc-200 pt-4 text-xs text-zinc-500">
          利用条件については{" "}
          <Link href="/terms" className="underline underline-offset-2 hover:text-zinc-800">
            利用規約
          </Link>{" "}
          をご確認ください。
        </p>
      </div>
    </main>
  );
}
