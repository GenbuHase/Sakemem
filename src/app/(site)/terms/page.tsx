import type { Metadata } from "next";
import Link from "next/link";
import { OperatorContactSection } from "@/components/legal/operator-contact-section";
import { PageHeader } from "@/components/ui/page-header";

export const metadata: Metadata = {
  title: "利用規約",
};

export default function TermsPage() {
  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-8 sm:px-6 sm:py-10">
      <PageHeader
        backHref="/"
        backLabel="トップに戻る"
        title="利用規約"
        description="最終更新日: 2026年12月20日"
      />

      <div className="space-y-6 text-sm leading-relaxed text-zinc-700">
        <section className="space-y-2">
          <h2 className="text-base font-semibold text-zinc-900">1. サービスの概要</h2>
          <p>
            Sakemem（以下「本サービス」）は、お酒とおつまみの晩酌記録を管理・共有するためのライフログサービスです。
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-semibold text-zinc-900">2. 利用対象と飲酒に関する注意</h2>
          <p>
            本サービスは20歳未満の飲酒を助長するものではありません。20歳未満の方の飲酒は法律で禁じられています。健康に配慮した適度な飲酒を心がけてください。
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-semibold text-zinc-900">3. アカウント管理</h2>
          <p>
            利用者は自身の責任においてログイン情報を管理するものとします。不正利用の恐れがある場合は、速やかにパスワードを変更してください。
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-semibold text-zinc-900">4. 投稿内容と公開範囲</h2>
          <p>
            記録は既定で「非公開」として保存されます。「限定公開」「公開」を選択した記録および公開プロフィールは、他の利用者に閲覧可能となります。自宅住所など他人に知られたくない情報は公開しないようご注意ください。
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-semibold text-zinc-900">5. 禁止事項</h2>
          <ul className="list-disc space-y-1 pl-5">
            <li>法令または公序良俗に反する行為</li>
            <li>第三者になりすます行為、または予約語を用いた誤認を招くユーザー名の取得</li>
            <li>本サービスの運営を妨害する行為、過度な負荷をかける行為</li>
            <li>第三者の権利・プライバシーを侵害する情報の公開</li>
          </ul>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-semibold text-zinc-900">6. 退会およびデータの削除</h2>
          <p>
            利用者はアカウント設定画面からいつでも退会でき、退会時にはプロフィール・記録・アップロード画像が削除されます。
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-semibold text-zinc-900">7. 免責事項・規約の変更</h2>
          <p>
            本サービスは現状有姿で提供され、継続的な提供・完全性・特定目的への適合性を保証するものではありません。本規約は必要に応じて更新され、本ページに掲載した時点で効力を生じます。
          </p>
        </section>

        <OperatorContactSection sectionNumber={8} />

        <p className="border-t border-zinc-200 pt-4 text-xs text-zinc-500">
          個人情報の取り扱いについては{" "}
          <Link href="/privacy" className="underline underline-offset-2 hover:text-zinc-800">
            プライバシーポリシー
          </Link>{" "}
          をご確認ください。
        </p>
      </div>
    </main>
  );
}
