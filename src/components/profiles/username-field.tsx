"use client";

import { useEffect, useId, useState } from "react";
import { useAuth } from "@/components/providers/auth-provider";
import { TextInput } from "@/components/ui/inputs";
import { isUsernameAvailable } from "@/lib/profiles/repository";
import { validateUsernameFormat } from "@/lib/profiles/validate-username";
import { createClient } from "@/lib/supabase/client";

type UsernameFieldProps = {
  defaultValue?: string;
  originalUsername?: string;
  onUsernameChange?: (username: string) => void;
};

type AvailabilityCheckResult = {
  username: string;
  status: "available" | "taken" | "error";
};

export function UsernameField({
  defaultValue = "",
  originalUsername,
  onUsernameChange,
}: UsernameFieldProps) {
  const { user } = useAuth();
  const messageId = useId();
  const [supabase] = useState(createClient);
  const [value, setValue] = useState(defaultValue);
  const [touched, setTouched] = useState(Boolean(defaultValue));
  const [debouncedValue, setDebouncedValue] = useState(defaultValue);
  const [checkResult, setCheckResult] = useState<AvailabilityCheckResult | null>(
    null,
  );

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedValue(value), 400);
    return () => clearTimeout(timer);
  }, [value]);

  const trimmed = value.trim();
  const debouncedTrimmed = debouncedValue.trim();
  const rawFormatError = validateUsernameFormat(trimmed);
  const formatError = !touched && !trimmed ? null : rawFormatError;
  const isUnchanged = Boolean(originalUsername) && trimmed === originalUsername;
  const shouldCheck = Boolean(
    !formatError &&
      !(Boolean(originalUsername) && debouncedTrimmed === originalUsername) &&
      debouncedTrimmed &&
      user,
  );
  const checking =
    shouldCheck &&
    debouncedTrimmed === trimmed &&
    checkResult?.username !== debouncedTrimmed;

  useEffect(() => {
    if (!shouldCheck || !user) {
      return;
    }

    let active = true;

    void isUsernameAvailable(supabase, debouncedTrimmed)
      .then((available) => {
        if (!active) return;
        setCheckResult({
          username: debouncedTrimmed,
          status: available ? "available" : "taken",
        });
      })
      .catch(() => {
        if (active) {
          setCheckResult({
            username: debouncedTrimmed,
            status: "error",
          });
        }
      });

    return () => {
      active = false;
    };
  }, [debouncedTrimmed, shouldCheck, supabase, user]);

  const matchedResult =
    !isUnchanged && checkResult?.username === trimmed ? checkResult : null;

  const displayedMessage =
    formatError ??
    (checking
      ? "確認中..."
      : matchedResult?.status === "available"
        ? "このユーザー名は使用できます"
        : matchedResult?.status === "taken"
          ? "このユーザー名は使用されています"
          : matchedResult?.status === "error"
            ? "ユーザー名を確認できませんでした"
            : null);

  const isError = Boolean(
    formatError || matchedResult?.status === "taken",
  );

  return (
    <div className="space-y-1">
      <TextInput
        id="username"
        name="username"
        label="ユーザー名"
        required
        value={value}
        onChange={(event) => {
          setTouched(true);
          setValue(event.target.value);
          onUsernameChange?.(event.target.value);
        }}
        onBlur={() => setTouched(true)}
        autoComplete="username"
        aria-describedby={displayedMessage ? messageId : undefined}
        aria-invalid={isError}
      />
      {displayedMessage ? (
        <p
          id={messageId}
          role={isError ? "alert" : "status"}
          className={`text-xs ${
            isError
              ? "text-red-600"
              : matchedResult?.status === "available"
                ? "text-emerald-600"
                : "text-zinc-500"
          }`}
        >
          {displayedMessage}
        </p>
      ) : null}
    </div>
  );
}
