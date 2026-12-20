"use client";

import { useRouter } from "next/navigation";
import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import {
  createRecords,
  type RecordActionState,
} from "@/app/actions/records";
import { useRecords } from "@/components/providers/records-provider";
import { Button } from "@/components/ui/button";
import { FormMessage } from "@/components/ui/form-message";
import { Select, TextInput } from "@/components/ui/inputs";
import { SectionCard } from "@/components/ui/section-card";
import { VisibilitySelector } from "@/components/sharing/visibility-selector";
import {
  CATEGORY_LABELS,
  isFoodCategory,
} from "@/lib/constants/categories";
import { RECORD_FIELD_MAX_LENGTHS } from "@/lib/records/parse-form";
import { RECORD_CATEGORIES, type RecordCategory } from "@/lib/types/record";
import { getTodayDateString } from "@/lib/utils/date";
import { PairFoodFields } from "./pair-food-fields";
import { RecordCoreFields } from "./record-core-fields";

const initialState: RecordActionState | null = null;
const MAX_PAIR_FOOD_COUNT = 20;

export function RecordForm() {
  const { status, loadRecords, upsertRecords } = useRecords();
  const router = useRouter();
  const [date, setDate] = useState("");
  const [category, setCategory] = useState<RecordCategory>("japanese-sake");
  const [includePairFood, setIncludePairFood] = useState(false);
  const nextPairKeyRef = useRef(2);
  const [pairFoodKeys, setPairFoodKeys] = useState<number[]>([1]);

  // SSR（UTC）とブラウザ（JST 等）の差異による Hydration Mismatch を避けるためマウント後に設定
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDate((current) => current || getTodayDateString());
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  async function submitAction(
    prevState: RecordActionState | null,
    formData: FormData,
  ): Promise<RecordActionState> {
    const result = await createRecords(prevState, formData);
    if (!result.error && result.records) {
      if (status !== "ready") {
        await loadRecords({ force: true }).catch(() => undefined);
      }
      upsertRecords(result.records);
      router.replace("/records");
    }
    return result;
  }

  const [state, formAction, pending] = useActionState(
    submitAction,
    initialState,
  );

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    // React 19 の form action による非制御フィールドの自動リセットを防ぐ
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    startTransition(() => {
      formAction(formData);
    });
  }

  function handleAddPairFood() {
    setPairFoodKeys((current) => {
      if (current.length >= MAX_PAIR_FOOD_COUNT) {
        return current;
      }
      const nextKey = nextPairKeyRef.current;
      nextPairKeyRef.current += 1;
      return [...current, nextKey];
    });
  }

  function handleRemovePairFood(targetKey: number) {
    setPairFoodKeys((current) =>
      current.length > 1 ? current.filter((key) => key !== targetKey) : current,
    );
  }

  const isFood = isFoodCategory(category);

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <SectionCard title="基本情報">
        <div className="space-y-4">
          <TextInput
            id="date"
            name="date"
            type="date"
            label="日付"
            required
            value={date}
            onChange={(event) => setDate(event.target.value)}
          />
          <TextInput
            id="place"
            name="place"
            label="場所"
            maxLength={RECORD_FIELD_MAX_LENGTHS.place}
            placeholder="居酒屋名、自宅 など"
          />
        </div>
      </SectionCard>

      <SectionCard title="記録">
        <div className="space-y-4">
          <Select
            id="category"
            name="category"
            label="カテゴリ"
            required
            value={category}
            onChange={(event) =>
              setCategory(event.target.value as RecordCategory)
            }
          >
            {RECORD_CATEGORIES.map((value) => (
              <option key={value} value={value}>
                {CATEGORY_LABELS[value]}
              </option>
            ))}
          </Select>

          <RecordCoreFields
            prefix="record"
            category={category}
            enableSakeSuggest={category === "japanese-sake"}
            nameLabel={isFood ? "おつまみの名前" : "名前"}
            namePlaceholder={
              isFood ? "枝豆、焼き鳥 など" : "銘柄名・商品名"
            }
            subInfoPlaceholder={
              isFood ? "ジャンル、調理法 など" : "スタイル、生産地 など"
            }
          />

          {!isFood ? (
            <PairFoodSection
              includePairFood={includePairFood}
              pairFoodKeys={pairFoodKeys}
              onTogglePair={setIncludePairFood}
              onAddPairFood={handleAddPairFood}
              onRemovePairFood={handleRemovePairFood}
            />
          ) : null}
        </div>
      </SectionCard>

      <SectionCard title="公開設定">
        <VisibilitySelector />
      </SectionCard>

      {state?.error ? (
        <FormMessage variant="error">{state.error}</FormMessage>
      ) : null}

      <Button type="submit" fullWidth size="lg" disabled={pending}>
        {pending ? "保存中..." : "記録を保存"}
      </Button>
    </form>
  );
}

type PairFoodSectionProps = {
  includePairFood: boolean;
  pairFoodKeys: number[];
  onTogglePair(checked: boolean): void;
  onAddPairFood(): void;
  onRemovePairFood(key: number): void;
};

function PairFoodSection({
  includePairFood,
  pairFoodKeys,
  onTogglePair,
  onAddPairFood,
  onRemovePairFood,
}: PairFoodSectionProps) {
  const canAddMore = pairFoodKeys.length < MAX_PAIR_FOOD_COUNT;

  return (
    <div className="border-t border-zinc-100 pt-4">
      <label className="flex cursor-pointer items-start gap-3 rounded-lg p-2 transition hover:bg-zinc-50">
        <input
          type="checkbox"
          name="include_pair_food"
          checked={includePairFood}
          onChange={(event) => onTogglePair(event.target.checked)}
          className="mt-0.5 h-4 w-4 rounded border-zinc-300 accent-zinc-900"
        />
        <span>
          <span className="block text-sm font-medium text-zinc-900">
            おつまみも同時に記録する（ペア）
          </span>
          <span className="mt-0.5 block text-xs text-zinc-500">
            同じ日のお酒とおつまみをまとめて記録できます
          </span>
        </span>
      </label>

      {includePairFood ? (
        <div className="mt-3 space-y-3 rounded-lg border border-zinc-200 bg-zinc-50 p-4">
          <input
            type="hidden"
            name="pair_food_count"
            value={pairFoodKeys.length}
          />
          <div className="space-y-3">
            {pairFoodKeys.map((itemKey, index) => (
              <PairFoodFields
                key={itemKey}
                index={index}
                required={index === 0}
                onRemove={
                  pairFoodKeys.length > 1
                    ? () => onRemovePairFood(itemKey)
                    : undefined
                }
              />
            ))}
          </div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onAddPairFood}
            disabled={!canAddMore}
          >
            {canAddMore
              ? "+ おつまみを追加"
              : `おつまみは最大${MAX_PAIR_FOOD_COUNT}件です`}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
