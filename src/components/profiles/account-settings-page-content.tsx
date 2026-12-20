"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { deleteAccount } from "@/app/actions/profiles";
import { useAuth } from "@/components/providers/auth-provider";
import { ThemeSettingsControl } from "@/components/theme/theme-settings-control";
import { Button } from "@/components/ui/button";
import { FormMessage } from "@/components/ui/form-message";
import { TextInput } from "@/components/ui/inputs";
import { PageHeader } from "@/components/ui/page-header";
import { SectionCard } from "@/components/ui/section-card";
import { recordsToCsv, recordsToJson } from "@/lib/records/export-records";
import { createClient } from "@/lib/supabase/client";
import type { SakememRecord } from "@/lib/types/record";

function triggerDownload(content: string, filename: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function fetchAllOwnRecords(
  supabase: ReturnType<typeof createClient>,
): Promise<SakememRecord[]> {
  const pageSize = 500;
  const all: SakememRecord[] = [];
  let from = 0;

  while (true) {
    const { data, error } = await supabase
      .from("records")
      .select("*")
      .order("date", { ascending: false })
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .range(from, from + pageSize - 1);

    if (error) {
      throw new Error("記録データの取得に失敗しました。");
    }

    const batch = data ?? [];
    all.push(...batch);
    if (batch.length < pageSize) {
      break;
    }
    from += pageSize;
  }

  return all;
}

export function AccountSettingsPageContent() {
  const { user, signOut } = useAuth();
  const [supabase] = useState(createClient);
  const router = useRouter();

  const [passwordPending, setPasswordPending] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSuccess, setPasswordSuccess] = useState<string | null>(null);

  const [exportPending, setExportPending] = useState<"json" | "csv" | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);

  const [confirmText, setConfirmText] = useState("");
  const [deletePending, setDeletePending] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  async function handlePasswordChange(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPasswordError(null);
    setPasswordSuccess(null);

    const form = event.currentTarget;
    const formData = new FormData(form);
    const newPassword = String(formData.get("new_password") ?? "");
    const confirmPassword = String(formData.get("confirm_password") ?? "");

    if (newPassword.length < 8) {
      setPasswordError("新しいパスワードは8文字以上で入力してください。");
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError("確認用パスワードが一致しません。");
      return;
    }

    setPasswordPending(true);
    try {
      const { error } = await supabase.auth.updateUser({
        password: newPassword,
      });
      if (error) {
        setPasswordError("パスワードの変更に失敗しました。再ログイン後にお試しください。");
        return;
      }
      setPasswordSuccess("パスワードを変更しました。");
      form.reset();
    } catch {
      setPasswordError("通信環境を確認のうえ、もう一度お試しください。");
    } finally {
      setPasswordPending(false);
    }
  }

  async function handleExport(format: "json" | "csv") {
    setExportPending(format);
    setExportError(null);
    try {
      const records = await fetchAllOwnRecords(supabase);
      const dateStamp = new Date().toISOString().slice(0, 10);
      if (format === "json") {
        triggerDownload(
          recordsToJson(records),
          `sakemem-records-${dateStamp}.json`,
          "application/json;charset=utf-8",
        );
      } else {
        triggerDownload(
          recordsToCsv(records),
          `sakemem-records-${dateStamp}.csv`,
          "text/csv;charset=utf-8",
        );
      }
    } catch (error) {
      setExportError(
        error instanceof Error
          ? error.message
          : "エクスポートに失敗しました。",
      );
    } finally {
      setExportPending(null);
    }
  }

  async function handleDeleteAccount(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setDeleteError(null);
    setDeletePending(true);

    try {
      const result = await deleteAccount(confirmText);
      if (result.error) {
        setDeleteError(result.error);
        return;
      }

      await signOut().catch(() => undefined);
      router.replace("/");
    } catch {
      setDeleteError("アカウント削除に失敗しました。通信環境を確認してください。");
    } finally {
      setDeletePending(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-8 sm:px-6 sm:py-10">
      <PageHeader
        backHref="/records"
        backLabel="タイムラインに戻る"
        title="アカウント設定"
        description="パスワード変更、記録データのエクスポート、退会手続きを行えます。"
      />

      <div className="space-y-6">
        <SectionCard title="ログイン中のアカウント">
          <p className="text-sm text-zinc-700">
            メールアドレス:{" "}
            <span className="font-medium text-zinc-900">
              {user?.email ?? "—"}
            </span>
          </p>
        </SectionCard>

        <SectionCard
          title="表示テーマ"
          description="ライト・ダーク・システム設定から選択できます。"
        >
          <ThemeSettingsControl />
        </SectionCard>

        <SectionCard title="パスワード変更">
          <form onSubmit={handlePasswordChange} className="space-y-4">
            <TextInput
              id="new_password"
              name="new_password"
              type="password"
              label="新しいパスワード"
              autoComplete="new-password"
              required
              minLength={8}
              placeholder="8文字以上"
            />
            <TextInput
              id="confirm_password"
              name="confirm_password"
              type="password"
              label="新しいパスワード（確認）"
              autoComplete="new-password"
              required
              minLength={8}
              placeholder="もう一度入力"
            />
            {passwordError ? (
              <FormMessage variant="error">{passwordError}</FormMessage>
            ) : null}
            {passwordSuccess ? (
              <FormMessage variant="success">{passwordSuccess}</FormMessage>
            ) : null}
            <Button type="submit" disabled={passwordPending}>
              {passwordPending ? "変更中..." : "パスワードを変更する"}
            </Button>
          </form>
        </SectionCard>

        <SectionCard
          title="データエクスポート"
          description="保存されているすべての晩酌記録をダウンロードできます。"
        >
          <div className="space-y-3">
            <div className="flex flex-wrap gap-3">
              <Button
                type="button"
                variant="secondary"
                disabled={exportPending !== null}
                onClick={() => void handleExport("json")}
              >
                {exportPending === "json" ? "作成中..." : "JSON でダウンロード"}
              </Button>
              <Button
                type="button"
                variant="secondary"
                disabled={exportPending !== null}
                onClick={() => void handleExport("csv")}
              >
                {exportPending === "csv" ? "作成中..." : "CSV でダウンロード"}
              </Button>
            </div>
            {exportError ? (
              <FormMessage variant="error">{exportError}</FormMessage>
            ) : null}
          </div>
        </SectionCard>

        <SectionCard
          title="アカウント削除（退会）"
          description="アカウントを削除すると、プロフィール・すべての記録・プロフィール画像が完全に削除され、元に戻せません。"
        >
          <form onSubmit={handleDeleteAccount} className="space-y-4">
            <TextInput
              id="confirm_delete"
              name="confirm_delete"
              label="確認のため「削除する」と入力してください"
              required
              value={confirmText}
              onChange={(event) => setConfirmText(event.target.value)}
              placeholder="削除する"
            />
            {deleteError ? (
              <FormMessage variant="error">{deleteError}</FormMessage>
            ) : null}
            <Button
              type="submit"
              variant="danger"
              disabled={deletePending || confirmText.trim() !== "削除する"}
            >
              {deletePending ? "削除中..." : "アカウントを完全に削除する"}
            </Button>
          </form>
        </SectionCard>
      </div>
    </div>
  );
}
