import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="mt-auto border-t border-zinc-200 bg-white">
      <div className="mx-auto flex max-w-3xl flex-col gap-3 px-4 py-6 text-xs text-zinc-500 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <p>
          © {new Date().getFullYear()} Sakemem · 20歳未満の飲酒は法律で禁じられています。
        </p>
        <nav aria-label="フッターリンク" className="flex flex-wrap gap-4">
          <Link href="/changelog" className="hover:text-zinc-800">
            更新情報
          </Link>
          <Link href="/terms" className="hover:text-zinc-800">
            利用規約
          </Link>
          <Link href="/privacy" className="hover:text-zinc-800">
            プライバシーポリシー
          </Link>
        </nav>
      </div>
    </footer>
  );
}
