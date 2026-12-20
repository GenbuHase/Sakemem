"use client";

import { useRouter } from "next/navigation";
import {
  startTransition,
  useActionState,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  createRecords,
  type RecordActionState,
} from "@/app/actions/records";
import { useAuth } from "@/components/providers/auth-provider";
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
import {
  clearRecordDraft,
  extractRecordDraftFromFormData,
  hasDraftContent,
  loadRecordDraft,
  saveRecordDraft,
  type RecordDraft,
  type RecordDraftItem,
} from "@/lib/records/draft-storage";
import { buildHistorySuggestions } from "@/lib/records/history-suggestions";
import { RECORD_FIELD_MAX_LENGTHS } from "@/lib/records/parse-form";
import { RECORD_CATEGORIES, type RecordCategory } from "@/lib/types/record";
import { getTodayDateString } from "@/lib/utils/date";
import { PairFoodFields } from "./pair-food-fields";
import { RecordCoreFields } from "./record-core-fields";
import { RecordImageUpload } from "./record-image-upload";

const initialState: RecordActionState | null = null;
const MAX_PAIR_FOOD_COUNT = 20;

export function RecordForm() {
  const { user } = useAuth();
  const userId = user?.id ?? "";
  const { status, records, loadRecords, upsertRecords } = useRecords();
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const saveTimerRef = useRef<number | null>(null);
  const placeListId = useId();
  const [date, setDate] = useState("");
  const [category, setCategory] = useState<RecordCategory>("japanese-sake");
  const [includePairFood, setIncludePairFood] = useState(false);
  const nextPairKeyRef = useRef(2);
  const [pairFoodKeys, setPairFoodKeys] = useState<number[]>([1]);
  const [pendingDraft, setPendingDraft] = useState<RecordDraft | null>(null);
  const [appliedDraft, setAppliedDraft] = useState<RecordDraft | null>(null);
  const [formResetKey, setFormResetKey] = useState(0);
  const [isDirty, setIsDirty] = useState(false);
  const [imageUploading, setImageUploading] = useState(false);

  const mainSuggestions = useMemo(
    () => buildHistorySuggestions(records, category),
    [category, records],
  );
  const foodSuggestions = useMemo(
    () => buildHistorySuggestions(records, "food"),
    [records],
  );

  // SSR（UTC）とブラウザ（JST 等）の差異による Hydration Mismatch を避けるためマウント後に設定
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDate((current) => current || getTodayDateString());
      if (userId) {
        const saved = loadRecordDraft(userId);
        if (saved) {
          setPendingDraft(saved);
        }
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, [userId]);

  useEffect(() => {
    if (!isDirty) return;
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [isDirty]);

  useEffect(() => {
    return () => {
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
      }
    };
  }, []);

  function scheduleDraftSave() {
    if (!userId || !formRef.current) return;
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
    }
    saveTimerRef.current = window.setTimeout(() => {
      if (!formRef.current) return;
      const draft = extractRecordDraftFromFormData(
        new FormData(formRef.current),
        category,
        includePairFood,
        pairFoodKeys.length,
      );
      setIsDirty(hasDraftContent(draft));
      saveRecordDraft(userId, draft);
    }, 400);
  }

  function handleRestoreDraft() {
    if (!pendingDraft) return;
    const count = Math.max(1, pendingDraft.pairFoods.length);
    const nextKeys = Array.from({ length: count }, () => {
      const nextKey = nextPairKeyRef.current;
      nextPairKeyRef.current += 1;
      return nextKey;
    });
    setDate(pendingDraft.date || getTodayDateString());
    setCategory(pendingDraft.category);
    setIncludePairFood(pendingDraft.includePairFood);
    setPairFoodKeys(nextKeys);
    setAppliedDraft(pendingDraft);
    setPendingDraft(null);
    setIsDirty(true);
    setFormResetKey((prev) => prev + 1);
  }

  function handleDiscardDraft() {
    if (userId) {
      clearRecordDraft(userId);
    }
    setPendingDraft(null);
  }

  async function submitAction(
    prevState: RecordActionState | null,
    formData: FormData,
  ): Promise<RecordActionState> {
    const result = await createRecords(prevState, formData);
    if (!result.error && result.records) {
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
      }
      if (userId) {
        clearRecordDraft(userId);
      }
      setIsDirty(false);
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
    scheduleDraftSave();
  }

  function handleRemovePairFood(targetKey: number) {
    setPairFoodKeys((current) =>
      current.length > 1 ? current.filter((key) => key !== targetKey) : current,
    );
    scheduleDraftSave();
  }

  const isFood = isFoodCategory(category);

  return (
    <div className="space-y-6">
      {pendingDraft ? (
        <div
          role="status"
          className="flex flex-col gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950 sm:flex-row sm:items-center sm:justify-between"
        >
          <p>前回の未保存の下書きがあります。続きから入力できます。</p>
          <div className="flex shrink-0 gap-2">
            <Button type="button" size="sm" onClick={handleRestoreDraft}>
              復元する
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={handleDiscardDraft}
            >
              破棄
            </Button>
          </div>
        </div>
      ) : null}

      <form
        key={formResetKey}
        ref={formRef}
        onSubmit={handleSubmit}
        onChange={scheduleDraftSave}
        className="space-y-6"
      >
        <SectionCard title="基本情報">
          <div className="space-y-4">
            <TextInput
              id="date"
              name="date"
              type="date"
              label="日付"
              required
              value={date}
              onChange={(event) => {
                setDate(event.target.value);
                scheduleDraftSave();
              }}
            />
            <TextInput
              id="place"
              name="place"
              label="場所"
              maxLength={RECORD_FIELD_MAX_LENGTHS.place}
              defaultValue={appliedDraft?.place ?? ""}
              list={mainSuggestions.places.length > 0 ? placeListId : undefined}
              placeholder="居酒屋名、自宅 など"
            />
            {mainSuggestions.places.length > 0 ? (
              <datalist id={placeListId}>
                {mainSuggestions.places.map((item) => (
                  <option key={item} value={item} />
                ))}
              </datalist>
            ) : null}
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
              onChange={(event) => {
                setCategory(event.target.value as RecordCategory);
                scheduleDraftSave();
              }}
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
              defaultName={appliedDraft?.main.name}
              defaultProducer={appliedDraft?.main.producer}
              defaultStyle={appliedDraft?.main.style}
              defaultSubInfo={appliedDraft?.main.sub_info}
              defaultRating={appliedDraft?.main.rating}
              defaultComment={appliedDraft?.main.comment}
              defaultFlavorMetrics={appliedDraft?.main.flavor_metrics}
              nameSuggestions={mainSuggestions.names}
              producerSuggestions={mainSuggestions.producers}
            />

            {!isFood ? (
              <PairFoodSection
                includePairFood={includePairFood}
                pairFoodKeys={pairFoodKeys}
                foodNameSuggestions={foodSuggestions.names}
                draftPairFoods={appliedDraft?.pairFoods}
                onTogglePair={(checked) => {
                  setIncludePairFood(checked);
                  scheduleDraftSave();
                }}
                onAddPairFood={handleAddPairFood}
                onRemovePairFood={handleRemovePairFood}
              />
            ) : null}
          </div>
        </SectionCard>

        <SectionCard title="写真">
          <RecordImageUpload onUploadingChange={setImageUploading} />
        </SectionCard>

        <SectionCard title="公開設定">
          <VisibilitySelector
            defaultValue={appliedDraft?.visibility ?? "private"}
            defaultHidePlace={appliedDraft?.hidePlaceWhenShared ?? true}
          />
        </SectionCard>

        {state?.error ? (
          <FormMessage variant="error">{state.error}</FormMessage>
        ) : null}

        <Button
          type="submit"
          fullWidth
          size="lg"
          disabled={pending || imageUploading}
        >
          {pending
            ? "保存中..."
            : imageUploading
              ? "写真をアップロード中..."
              : "記録を保存"}
        </Button>
      </form>
    </div>
  );
}

type PairFoodSectionProps = {
  includePairFood: boolean;
  pairFoodKeys: number[];
  foodNameSuggestions: readonly string[];
  draftPairFoods?: RecordDraftItem[];
  onTogglePair(checked: boolean): void;
  onAddPairFood(): void;
  onRemovePairFood(key: number): void;
};

function PairFoodSection({
  includePairFood,
  pairFoodKeys,
  foodNameSuggestions,
  draftPairFoods,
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
            {pairFoodKeys.map((itemKey, index) => {
              const draftItem = draftPairFoods?.[index];
              return (
                <PairFoodFields
                  key={itemKey}
                  index={index}
                  required={index === 0}
                  nameSuggestions={foodNameSuggestions}
                  defaultName={draftItem?.name}
                  defaultSubInfo={draftItem?.sub_info}
                  defaultRating={draftItem?.rating}
                  defaultComment={draftItem?.comment}
                  defaultFlavorMetrics={draftItem?.flavor_metrics}
                  onRemove={
                    pairFoodKeys.length > 1
                      ? () => onRemovePairFood(itemKey)
                      : undefined
                  }
                />
              );
            })}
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
