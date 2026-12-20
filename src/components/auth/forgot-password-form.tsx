"use client";

import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { FormMessage } from "@/components/ui/form-message";
import { TextInput } from "@/components/ui/inputs";
import { SectionCard } from "@/components/ui/section-card";
import { createClient } from "@/lib/supabase/client";

export function ForgotPasswordForm() {
  const [supabase] = useState(createClient);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);
    setSuccess(null);

    const email = String(new FormData(event.currentTarget).get("email") ?? "").trim();

    try {
      const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent("/reset-password")}`;
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(
        email,
        { redirectTo },
      );
      if (resetError) {
        setError("メールの送信に失敗しました。時間をおいてもう一度お試しください。");
        return;
      }

      // アカウント有無を推測されないよう、常に同じ成功メッセージを返す
      setSuccess(
        "ご入力のメールアドレスにパスワード再設定用のリンクを送信しました。メールが届かない場合は迷惑メールフォルダをご確認ください。",
      );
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
          パスワード再設定
        </h1>
        <p className="mt-2 text-sm text-zinc-600">
          登録済みのメールアドレス宛に再設定用リンクを送信します。
        </p>
      </div>

      <SectionCard>
        <form onSubmit={handleSubmit} className="space-y-4">
          <TextInput
            id="email"
            name="email"
            type="email"
            label="メールアドレス"
            autoComplete="email"
            required
            placeholder="you@example.com"
          />

          {error ? <FormMessage variant="error">{error}</FormMessage> : null}
          {success ? <FormMessage variant="success">{success}</FormMessage> : null}

          <Button type="submit" fullWidth disabled={pending}>
            {pending ? "送信中..." : "再設定メールを送信"}
          </Button>
        </form>
      </SectionCard>

      <p className="mt-6 text-center text-sm text-zinc-600">
        <Link
          href="/login"
          className="font-medium text-zinc-900 underline-offset-4 hover:underline"
        >
          ログイン画面に戻る
        </Link>
      </p>
    </div>
  );
}
