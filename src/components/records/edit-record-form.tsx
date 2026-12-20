"use client";

import { useRouter } from "next/navigation";
import { startTransition, useActionState, useEffect, useId, useMemo, useState } from "react";
import {
  updateRecord,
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
  DRINK_CATEGORIES,
  isFoodCategory,
} from "@/lib/constants/categories";
import { buildHistorySuggestions } from "@/lib/records/history-suggestions";
import { RECORD_FIELD_MAX_LENGTHS } from "@/lib/records/parse-form";
import { signRecordImageUrls } from "@/lib/records/record-image";
import { createClient } from "@/lib/supabase/client";
import type { RecordCategory, SakememRecord } from "@/lib/types/record";
import { RecordCoreFields } from "./record-core-fields";
import { RecordImageUpload } from "./record-image-upload";

const initialState: RecordActionState | null = null;

type EditRecordFormProps = {
  record: SakememRecord;
};

export function EditRecordForm({ record }: EditRecordFormProps) {
  const [supabase] = useState(createClient);
  const { records, upsertRecords } = useRecords();
  const router = useRouter();
  const placeListId = useId();
  const [category, setCategory] = useState<RecordCategory>(record.category);
  const [initialPreviewUrl, setInitialPreviewUrl] = useState<string | null>(null);
  const [imageUploading, setImageUploading] = useState(false);
  const suggestions = useMemo(
    () => buildHistorySuggestions(records, category),
    [category, records],
  );

  useEffect(() => {
    if (!record.image_path) return;
    let active = true;
    void signRecordImageUrls(supabase, [record.image_path])
      .then((urls) => {
        if (active && record.image_path && urls[record.image_path]) {
          setInitialPreviewUrl(urls[record.image_path]);
        }
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [record.image_path, supabase]);

  async function submitAction(
    prevState: RecordActionState | null,
    formData: FormData,
  ): Promise<RecordActionState> {
    const result = await updateRecord(prevState, formData);
    if (!result.error && result.records) {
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

  const isFood = isFoodCategory(record.category);
  const categoryOptions = isFood
    ? (["food"] as const satisfies readonly RecordCategory[])
    : DRINK_CATEGORIES;

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <input type="hidden" name="id" value={record.id} />

      <SectionCard title="基本情報">
        <div className="space-y-4">
          <TextInput
            id="date"
            name="date"
            type="date"
            label="日付"
            required
            defaultValue={record.date}
          />
          <TextInput
            id="place"
            name="place"
            label="場所"
            maxLength={RECORD_FIELD_MAX_LENGTHS.place}
            list={suggestions.places.length > 0 ? placeListId : undefined}
            placeholder="居酒屋名、自宅 など"
            defaultValue={record.place ?? ""}
          />
          {suggestions.places.length > 0 ? (
            <datalist id={placeListId}>
              {suggestions.places.map((item) => (
                <option key={item} value={item} />
              ))}
            </datalist>
          ) : null}
        </div>
      </SectionCard>

      <SectionCard title="記録">
        <div className="space-y-4">
          {/*
            おつまみカテゴリの編集ではカテゴリ変更不可。
            disabled な select は送信されないため、hidden で値を保持する。
          */}
          {isFood ? <input type="hidden" name="category" value="food" /> : null}
          <Select
            id="category"
            name={isFood ? undefined : "category"}
            label="カテゴリ"
            required
            value={category}
            onChange={(event) =>
              setCategory(event.target.value as RecordCategory)
            }
            disabled={isFood}
          >
            {categoryOptions.map((value) => (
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
            namePlaceholder={isFood ? "枝豆、焼き鳥 など" : "銘柄名・商品名"}
            subInfoPlaceholder={
              isFood ? "ジャンル、調理法 など" : "スタイル、生産地 など"
            }
            defaultName={record.name}
            defaultProducer={record.producer ?? ""}
            defaultStyle={record.style}
            defaultSubInfo={record.sub_info ?? ""}
            defaultRating={record.rating}
            defaultComment={record.comment ?? ""}
            defaultFlavorMetrics={record.flavor_metrics}
            nameSuggestions={suggestions.names}
            producerSuggestions={suggestions.producers}
          />
        </div>
      </SectionCard>

      <SectionCard title="写真">
        <RecordImageUpload
          initialImagePath={record.image_path ?? null}
          initialPreviewUrl={initialPreviewUrl}
          onUploadingChange={setImageUploading}
        />
      </SectionCard>

      <SectionCard title="公開設定">
        <VisibilitySelector
          defaultValue={record.visibility ?? "private"}
          defaultHidePlace={record.hide_place_when_shared ?? false}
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
          ? "更新中..."
          : imageUploading
            ? "写真をアップロード中..."
            : "変更を保存"}
      </Button>
    </form>
  );
}
