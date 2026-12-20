"use client";

import type { KeyboardEvent } from "react";
import { useCallback, useEffect, useState } from "react";
import type { SakeSuggestion } from "@/lib/sakenowa/types";

const DEBOUNCE_MS = 300;

type SuggestionsState = {
  suggestions: SakeSuggestion[];
  isOpen: boolean;
  isLoading: boolean;
  highlightedIndex: number;
  error: string | null;
};

const INITIAL_STATE: SuggestionsState = {
  suggestions: [],
  isOpen: false,
  isLoading: false,
  highlightedIndex: -1,
  error: null,
};

export type UseSakeSuggestionsResult = SuggestionsState & {
  open(): void;
  close(): void;
  reset(): void;
  setHighlightedIndex(index: number): void;
  handleKeyDown(event: KeyboardEvent<HTMLInputElement>): void;
};

export function useSakeSuggestions(
  query: string,
  enabled: boolean,
  onSelect?: (suggestion: SakeSuggestion) => void,
): UseSakeSuggestionsResult {
  const [state, setState] = useState<SuggestionsState>(INITIAL_STATE);
  const trimmed = query.trim();
  const active = enabled && trimmed.length >= 1;

  useEffect(() => {
    if (!active) {
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setState((prev) => ({ ...prev, isLoading: true, error: null }));

      try {
        const response = await fetch(
          `/api/sakenowa/suggest?q=${encodeURIComponent(trimmed)}`,
          { signal: controller.signal },
        );
        if (!response.ok) {
          throw new Error("候補の取得に失敗しました。");
        }
        const payload = (await response.json()) as {
          suggestions?: SakeSuggestion[];
        };
        const next = payload.suggestions ?? [];

        if (!controller.signal.aborted) {
          setState({
            suggestions: next,
            isOpen: next.length > 0,
            isLoading: false,
            highlightedIndex: -1,
            error: null,
          });
        }
      } catch {
        if (!controller.signal.aborted) {
          setState({
            ...INITIAL_STATE,
            error: "候補を取得できませんでした。そのまま手入力できます。",
          });
        }
      }
    }, DEBOUNCE_MS);

    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [active, trimmed]);

  const open = useCallback(() => {
    setState((prev) =>
      prev.suggestions.length > 0 ? { ...prev, isOpen: true } : prev,
    );
  }, []);

  const close = useCallback(() => {
    setState((prev) =>
      prev.isOpen ? { ...prev, isOpen: false, highlightedIndex: -1 } : prev,
    );
  }, []);

  const reset = useCallback(() => {
    setState(INITIAL_STATE);
  }, []);

  const setHighlightedIndex = useCallback((index: number) => {
    setState((prev) => ({ ...prev, highlightedIndex: index }));
  }, []);

  const effectiveState = active ? state : INITIAL_STATE;

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    // IME 変換確定時の Enter 等を候補選択として誤処理しない
    if (event.nativeEvent.isComposing) {
      return;
    }

    const { suggestions, isOpen, highlightedIndex } = effectiveState;
    if (!isOpen || suggestions.length === 0) {
      return;
    }

    switch (event.key) {
      case "ArrowDown":
        event.preventDefault();
        setHighlightedIndex(
          highlightedIndex < suggestions.length - 1
            ? highlightedIndex + 1
            : 0,
        );
        break;

      case "ArrowUp":
        event.preventDefault();
        setHighlightedIndex(
          highlightedIndex > 0
            ? highlightedIndex - 1
            : suggestions.length - 1,
        );
        break;

      case "Enter":
        if (highlightedIndex >= 0) {
          event.preventDefault();
          const selected = suggestions[highlightedIndex];
          setState(INITIAL_STATE);
          onSelect?.(selected);
        }
        break;

      case "Escape":
        close();
        break;
    }
  }

  return {
    ...effectiveState,
    open,
    close,
    reset,
    setHighlightedIndex,
    handleKeyDown,
  };
}
