"use client";

import { useState } from "react";
import { Select, TextArea } from "@/components/ui/inputs";
import { getProducerLabel, isFoodCategory } from "@/lib/constants/categories";
import {
  getDrinkStyleOptions,
  getSubInfoPlaceholderForCategory,
  hasDrinkStyles,
} from "@/lib/constants/drink-styles";
import { RECORD_FIELD_MAX_LENGTHS } from "@/lib/records/parse-form";
import type { FlavorMetrics, RecordCategory } from "@/lib/types/record";
import { DrinkIdentityFields } from "./drink-identity-fields";
import { FlavorMetricsInput } from "./flavor-metrics-input";
import { RatingInput } from "./rating-input";

type RecordCoreFieldsProps = {
  prefix: string;
  category: RecordCategory;
  enableSakeSuggest?: boolean;
  nameRequired?: boolean;
  nameLabel: string;
  namePlaceholder?: string;
  producerLabel?: string;
  producerPlaceholder?: string;
  subInfoLabel?: string;
  subInfoPlaceholder?: string;
  ratingLabel?: string;
  commentLabel?: string;
  commentPlaceholder?: string;
  defaultName?: string;
  defaultProducer?: string;
  defaultStyle?: string | null;
  defaultSubInfo?: string;
  defaultRating?: number | null;
  defaultComment?: string;
  defaultFlavorMetrics?: FlavorMetrics;
  nameSuggestions?: readonly string[];
  producerSuggestions?: readonly string[];
};

/**
 * 1 件分のレコードに対する入力フィールド一式（名前・蔵元/メーカー・補助情報・評価・味の評価・メモ）。
 * `prefix` を変えるだけで複数件をフォーム内に並べられる。
 */
export function RecordCoreFields({
  prefix,
  category,
  enableSakeSuggest = false,
  nameRequired = true,
  nameLabel,
  namePlaceholder,
  producerLabel,
  producerPlaceholder,
  subInfoLabel,
  subInfoPlaceholder,
  ratingLabel = "総合評価",
  commentLabel = "メモ",
  commentPlaceholder = "感想やメモ",
  defaultName,
  defaultProducer,
  defaultStyle,
  defaultSubInfo,
  defaultRating,
  defaultComment,
  defaultFlavorMetrics,
  nameSuggestions,
  producerSuggestions,
}: RecordCoreFieldsProps) {
  const nameField = `${prefix}_name`;
  const producerField = `${prefix}_producer`;
  const subInfoField = `${prefix}_sub_info`;
  const commentField = `${prefix}_comment`;
  const isFood = isFoodCategory(category);
  const showStyleSelect = hasDrinkStyles(category);
  const [style, setStyle] = useState(defaultStyle ?? "");
  const validStyle =
    showStyleSelect &&
    style &&
    getDrinkStyleOptions(category).some((option) => option.key === style)
      ? style
      : "";
  const stylePlaceholder = getSubInfoPlaceholderForCategory(category);
  const resolvedSubInfoPlaceholder = stylePlaceholder ?? subInfoPlaceholder;

  return (
    <>
      {showStyleSelect ? (
        <Select
          id={`${prefix}_style`}
          name={`${prefix}_style`}
          label="種類"
          value={validStyle}
          onChange={(event) => setStyle(event.target.value)}
        >
          <option value="">未選択</option>
          {getDrinkStyleOptions(category).map((option) => (
            <option key={option.key} value={option.key}>
              {option.label}
            </option>
          ))}
        </Select>
      ) : null}

      <DrinkIdentityFields
        enableSakeSuggest={enableSakeSuggest}
        showProducer={!isFood}
        nameField={nameField}
        producerField={producerField}
        subInfoField={subInfoField}
        nameId={nameField}
        producerId={producerField}
        subInfoId={subInfoField}
        nameLabel={nameLabel}
        namePlaceholder={namePlaceholder}
        producerLabel={producerLabel ?? getProducerLabel(category)}
        producerPlaceholder={producerPlaceholder}
        subInfoLabel={showStyleSelect ? "補助情報" : subInfoLabel}
        subInfoPlaceholder={resolvedSubInfoPlaceholder}
        nameRequired={nameRequired}
        defaultName={defaultName}
        defaultProducer={defaultProducer}
        defaultSubInfo={defaultSubInfo}
        nameSuggestions={nameSuggestions}
        producerSuggestions={producerSuggestions}
      />

      <RatingInput
        name={`${prefix}_rating`}
        label={ratingLabel}
        defaultValue={defaultRating}
      />
      <FlavorMetricsInput
        key={`${category}:${validStyle || "default"}`}
        prefix={prefix}
        category={category}
        style={showStyleSelect ? validStyle || null : undefined}
        defaultValues={defaultFlavorMetrics}
      />

      <TextArea
        id={commentField}
        name={commentField}
        label={commentLabel}
        maxLength={RECORD_FIELD_MAX_LENGTHS.comment}
        defaultValue={defaultComment}
        placeholder={commentPlaceholder}
      />
    </>
  );
}
