import type { Metadata } from "next";
import { ChangelogList } from "@/components/announcements/changelog-list";
import { PageHeader } from "@/components/ui/page-header";

export const metadata: Metadata = {
  title: "更新情報",
};

export default function ChangelogPage() {
  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-8 sm:px-6 sm:py-10">
      <PageHeader
        backHref="/"
        backLabel="トップに戻る"
        title="更新情報"
        description="Sakemem の機能追加や改善のお知らせです。"
      />
      <ChangelogList />
    </main>
  );
}
