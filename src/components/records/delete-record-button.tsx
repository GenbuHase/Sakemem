"use client";

import { useEffect, useState, useTransition } from "react";
import { deleteRecord } from "@/app/actions/records";
import { useRecords } from "@/components/providers/records-provider";
import { Button } from "@/components/ui/button";

type DeleteRecordButtonProps = {
  id: string;
  pairId?: string | null;
  label?: string;
};

export function DeleteRecordButton({
  id,
  pairId = null,
  label = "削除",
}: DeleteRecordButtonProps) {
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const { loadRecords, removeRecords, upsertRecords } = useRecords();

  useEffect(() => {
    if (!confirming) return;
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setConfirming(false);
      }
    };
    document.addEventListener("keydown", handleEscape);
    return () => document.removeEventListener("keydown", handleEscape);
  }, [confirming]);

  function handleConfirmDelete() {
    setError(null);
    startTransition(async () => {
      const removedRecords = removeRecords([id]);

      try {
        const result = await deleteRecord(id);
        if (result.error) {
          await loadRecords({ force: true }).catch(() => {
            upsertRecords(removedRecords);
          });
          setError(result.error);
          setConfirming(false);
          return;
        }

        if (result.records) {
          upsertRecords(result.records);
        }
        setConfirming(false);
      } catch {
        upsertRecords(removedRecords);
        setError("削除に失敗しました。通信環境を確認してください。");
        setConfirming(false);
      }
    });
  }

  if (confirming) {
    return (
      <div
        className="flex flex-wrap items-center gap-1"
        role="group"
        aria-label={
          pairId
            ? "削除確認（ペア相手は残ります）"
            : "削除確認"
        }
      >
        <Button
          type="button"
          variant="secondary"
          size="sm"
          disabled={isPending}
          onClick={() => setConfirming(false)}
        >
          取消
        </Button>
        <Button
          type="button"
          variant="danger"
          size="sm"
          disabled={isPending}
          onClick={handleConfirmDelete}
        >
          {isPending ? "削除中..." : "削除する"}
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-end">
      <Button
        type="button"
        variant="danger"
        size="sm"
        disabled={isPending}
        onClick={() => {
          setError(null);
          setConfirming(true);
        }}
      >
        {isPending ? "削除中..." : label}
      </Button>
      {error ? (
        <span role="alert" className="mt-1 text-right text-xs text-red-600">
          {error}
        </span>
      ) : null}
    </div>
  );
}
