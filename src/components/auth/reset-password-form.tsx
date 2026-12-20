"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useAuth } from "@/components/providers/auth-provider";
import { Button } from "@/components/ui/button";
import { FormMessage } from "@/components/ui/form-message";
import { TextInput } from "@/components/ui/inputs";
import { SectionCard } from "@/components/ui/section-card";
import { createClient } from "@/lib/supabase/client";

export function ResetPasswordForm() {
  const [supabase] = useState(createClient);
  const { status } = useAuth();
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSuccess(null);

    const formData = new FormData(event.currentTarget);
    const password = String(formData.get("password") ?? "");
    const confirmPassword = String(formData.get("confirm_password") ?? "");

    if (password.length < 8) {
      setError("パスワードは8文字以上で入力してください。");
      return;
    }
    if (password !== confirmPassword) {
      setError("確認用パスワードが一致しません。");
      return;
    }

    setPending(true);
    try {
      const { error: updateError } = await supabase.auth.updateUser({
        password,
      });
      if (updateError) {
        setError("パスワードの更新に失敗しました。リンクの有効期限が切れている可能性があります。");
        return;
      }

      setSuccess("パスワードを更新しました。タイムラインへ移動します...");
      window.setTimeout(() => {
        router.replace("/records");
      }, 1200);
    } catch {
      setError("通信環境を確認のうえ、もう一度お試しください。");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="w-full max-w-sm">
      <div className="mb-6 text-center">
        <p className="text-sm font-medium tracking-widest text-zinc-500 uppercase">
          Sakemem
        </p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-zinc-900">
          新しいパスワードを設定
        </h1>
      </div>

      <SectionCard>
        {status === "anonymous" ? (
          <div className="space-y-4 text-sm text-zinc-600">
            <p>
              パスワード再設定用のリンクが無効か、有効期限が切れています。もう一度メール送信をお試しください。
            </p>
            <Link
              href="/forgot-password"
              className="inline-block font-medium text-zinc-900 underline underline-offset-4"
            >
              再設定メールを送り直す
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <TextInput
              id="password"
              name="password"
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

            {error ? <FormMessage variant="error">{error}</FormMessage> : null}
            {success ? <FormMessage variant="success">{success}</FormMessage> : null}

            <Button type="submit" fullWidth disabled={pending || status === "loading"}>
              {pending ? "更新中..." : "パスワードを更新"}
            </Button>
          </form>
        )}
      </SectionCard>
    </div>
  );
}
