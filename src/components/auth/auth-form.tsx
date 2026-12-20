"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { useAuth } from "@/components/providers/auth-provider";
import { Button } from "@/components/ui/button";
import { FormMessage } from "@/components/ui/form-message";
import { TextInput } from "@/components/ui/inputs";
import { SectionCard } from "@/components/ui/section-card";
import { sanitizeNextPath } from "@/lib/auth/safe-redirect";
import { createClient } from "@/lib/supabase/client";

type AuthFormProps = {
  mode: "login" | "signup";
};

type AuthFormState = {
  error?: string;
  success?: string;
  pendingEmail?: string;
};

const AUTH_ERROR_MESSAGES: Record<string, string> = {
  auth_failed: "認証に失敗しました。もう一度お試しください。",
};

const MODE_CONFIG = {
  login: {
    title: "ログイン",
    submitLabel: "ログイン",
    alternateHref: "/signup",
    alternateLabel: "アカウントをお持ちでない方はこちら",
    passwordAutoComplete: "current-password" as const,
    passwordMinLength: 6,
    passwordPlaceholder: "6文字以上",
  },
  signup: {
    title: "新規登録",
    submitLabel: "登録する",
    alternateHref: "/login",
    alternateLabel: "すでにアカウントをお持ちの方はこちら",
    passwordAutoComplete: "new-password" as const,
    passwordMinLength: 8,
    passwordPlaceholder: "8文字以上",
  },
};

export function AuthForm({ mode }: AuthFormProps) {
  const [supabase] = useState(createClient);
  const [state, setState] = useState<AuthFormState | null>(null);
  const [pending, setPending] = useState(false);
  const [resendPending, setResendPending] = useState(false);
  const { status } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const config = MODE_CONFIG[mode];
  const safeNext = sanitizeNextPath(searchParams.get("next"), "/records");
  const queryErrorCode = mode === "login" ? searchParams.get("error") : null;
  const queryError =
    queryErrorCode && queryErrorCode in AUTH_ERROR_MESSAGES
      ? AUTH_ERROR_MESSAGES[queryErrorCode]
      : null;

  useEffect(() => {
    if (status === "authenticated") {
      router.replace(safeNext);
    }
  }, [router, safeNext, status]);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setState(null);

    const formData = new FormData(event.currentTarget);
    const email = String(formData.get("email") ?? "").trim();
    const password = String(formData.get("password") ?? "");

    try {
      if (mode === "login") {
        const { error } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (error) {
          setState({
            error:
              "ログインに失敗しました。メールアドレスとパスワードを確認してください。",
          });
          return;
        }

        router.replace(safeNext);
        return;
      }

      if (password.length < 8) {
        setState({ error: "パスワードは8文字以上で入力してください。" });
        return;
      }

      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback`,
        },
      });
      if (error) {
        setState({
          error: "登録に失敗しました。別のメールアドレスをお試しください。",
        });
        return;
      }

      if (data.user && !data.session) {
        setState({
          success:
            "確認メールを送信しました。メール内のリンクから登録を完了してください。",
          pendingEmail: email,
        });
        return;
      }

      router.replace(safeNext);
    } catch {
      setState({
        error:
          mode === "login"
            ? "ログインに失敗しました。通信環境を確認してください。"
            : "登録に失敗しました。通信環境を確認してください。",
      });
    } finally {
      setPending(false);
    }
  }

  async function handleResend() {
    const email = state?.pendingEmail;
    if (!email) return;

    setResendPending(true);
    try {
      const { error } = await supabase.auth.resend({
        type: "signup",
        email,
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback`,
        },
      });
      if (error) {
        setState((prev) => ({
          ...prev,
          error: "確認メールの再送に失敗しました。しばらく経ってから再度お試しください。",
        }));
        return;
      }
      setState({
        success: "確認メールを再送しました。受信トレイをご確認ください。",
        pendingEmail: email,
      });
    } catch {
      setState((prev) => ({
        ...prev,
        error: "通信環境を確認のうえ、もう一度お試しください。",
      }));
    } finally {
      setResendPending(false);
    }
  }

  if (status !== "anonymous") {
    return (
      <div
        className="h-80 w-full max-w-sm animate-pulse rounded-xl bg-zinc-100"
        aria-busy="true"
        aria-label="認証状態を確認しています"
      />
    );
  }

  return (
    <div className="w-full max-w-sm">
      <div className="mb-6 text-center">
        <p className="text-sm font-medium tracking-widest text-zinc-500 uppercase">
          Sakemem
        </p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-zinc-900">
          {config.title}
        </h1>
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

          <TextInput
            id="password"
            name="password"
            type="password"
            label="パスワード"
            autoComplete={config.passwordAutoComplete}
            required
            minLength={config.passwordMinLength}
            placeholder={config.passwordPlaceholder}
          />

          {mode === "login" ? (
            <div className="text-right">
              <Link
                href="/forgot-password"
                className="text-xs font-medium text-zinc-600 underline-offset-4 hover:text-zinc-900 hover:underline"
              >
                パスワードをお忘れですか？
              </Link>
            </div>
          ) : null}

          {state?.error ?? queryError ? (
            <FormMessage variant="error">
              {state?.error ?? queryError}
            </FormMessage>
          ) : null}

          {state?.success ? (
            <div className="space-y-2">
              <FormMessage variant="success">{state.success}</FormMessage>
              {state.pendingEmail ? (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  fullWidth
                  disabled={resendPending}
                  onClick={() => void handleResend()}
                >
                  {resendPending ? "再送中..." : "確認メールを再送する"}
                </Button>
              ) : null}
            </div>
          ) : null}

          <Button type="submit" fullWidth disabled={pending}>
            {pending ? "処理中..." : config.submitLabel}
          </Button>

          {mode === "signup" ? (
            <p className="text-xs leading-relaxed text-zinc-500">
              登録することで、
              <Link href="/terms" className="underline underline-offset-2 hover:text-zinc-800">
                利用規約
              </Link>
              および
              <Link href="/privacy" className="underline underline-offset-2 hover:text-zinc-800">
                プライバシーポリシー
              </Link>
              に同意したものとみなします。20歳未満の方の飲酒は法律で禁じられています。
            </p>
          ) : null}
        </form>
      </SectionCard>

      <p className="mt-6 text-center text-sm text-zinc-600">
        <Link
          href={config.alternateHref}
          className="font-medium text-zinc-900 underline-offset-4 hover:underline"
        >
          {config.alternateLabel}
        </Link>
      </p>
    </div>
  );
}
