import {
  hasDrinkStyles,
  type DrinkCategoryWithStyles,
} from "@/lib/constants/drink-styles";
import type { RecordCategory } from "@/lib/types/record";

export type FlavorMetricDef = {
  key: string;
  label: string;
};

export const FLAVOR_METRICS_BY_CATEGORY: Record<
  RecordCategory,
  FlavorMetricDef[]
> = {
  "japanese-sake": [
    { key: "sweetness", label: "甘み" },
    { key: "acidity", label: "酸味" },
    { key: "aroma", label: "香り" },
  ],
  beer: [
    { key: "bitterness", label: "苦味" },
    { key: "body", label: "コク" },
    { key: "aroma", label: "香り" },
  ],
  wine: [
    { key: "body", label: "ボディ" },
    { key: "acidity", label: "酸味" },
    { key: "aroma", label: "香り" },
  ],
  sour: [
    { key: "acidity", label: "酸味" },
    { key: "sweetness", label: "甘さ" },
  ],
  shochu: [
    { key: "aroma", label: "香り" },
    { key: "umami", label: "旨み" },
    { key: "finish", label: "キレ" },
  ],
  whiskey: [
    { key: "aroma", label: "香り" },
    { key: "smoky", label: "スモーキー" },
    { key: "finish", label: "キレ" },
  ],
  liqueur: [
    { key: "sweetness", label: "甘さ" },
    { key: "acidity", label: "酸味" },
    { key: "fruitiness", label: "果実感" },
  ],
  cocktail: [
    { key: "sweetness", label: "甘さ" },
    { key: "acidity", label: "酸味" },
    { key: "balance", label: "バランス" },
  ],
  food: [
    { key: "saltiness", label: "塩味" },
    { key: "umami", label: "旨み" },
    { key: "spiciness", label: "辛み" },
  ],
  other: [
    { key: "aroma", label: "香り" },
    { key: "body", label: "コク" },
    { key: "finish", label: "キレ" },
  ],
};

const FLAVOR_METRICS_BY_STYLE: Partial<
  Record<DrinkCategoryWithStyles, Record<string, FlavorMetricDef[]>>
> = {
  wine: {
    red: [
      { key: "body", label: "ボディ" },
      { key: "tannin", label: "渋み" },
      { key: "acidity", label: "酸味" },
    ],
    white: [
      { key: "acidity", label: "酸味" },
      { key: "aroma", label: "香り" },
      { key: "sweetness", label: "甘口度" },
    ],
    rose: [
      { key: "body", label: "ボディ" },
      { key: "acidity", label: "酸味" },
      { key: "aroma", label: "香り" },
    ],
    sparkling: [
      { key: "acidity", label: "酸味" },
      { key: "sweetness", label: "甘口度" },
      { key: "aroma", label: "香り" },
    ],
    other: FLAVOR_METRICS_BY_CATEGORY.wine,
  },
  whiskey: {
    scotch: [
      { key: "aroma", label: "香り" },
      { key: "smoky", label: "スモーキー" },
      { key: "finish", label: "キレ" },
    ],
    bourbon: [
      { key: "aroma", label: "香り" },
      { key: "sweetness", label: "甘み" },
      { key: "finish", label: "キレ" },
    ],
    irish: [
      { key: "aroma", label: "香り" },
      { key: "body", label: "ボディ" },
      { key: "finish", label: "キレ" },
    ],
    japanese: [
      { key: "aroma", label: "香り" },
      { key: "body", label: "ボディ" },
      { key: "finish", label: "キレ" },
    ],
    other: FLAVOR_METRICS_BY_CATEGORY.whiskey,
  },
};

/** 種類別評価軸の表示用ラベル（FLAVOR_METRICS_BY_STYLE から導出、過去データの互換表示用） */
export const STYLE_AWARE_FLAVOR_LABELS: Partial<
  Record<DrinkCategoryWithStyles, Record<string, string>>
> = Object.fromEntries(
  Object.entries(FLAVOR_METRICS_BY_STYLE).map(([category, byStyle]) => {
    const labels: Record<string, string> = {};
    for (const defs of Object.values(byStyle ?? {})) {
      for (const { key, label } of defs) {
        if (!(key in labels)) {
          labels[key] = label;
        }
      }
    }
    return [category, labels];
  }),
);

export function getFlavorMetricsForStyle(
  category: RecordCategory,
  style: string | null | undefined,
): FlavorMetricDef[] | null {
  if (!hasDrinkStyles(category) || !style) {
    return null;
  }

  return FLAVOR_METRICS_BY_STYLE[category]?.[style] ?? null;
}

export function getFlavorMetricDefs(
  category: RecordCategory,
  style?: string | null,
): FlavorMetricDef[] {
  return (
    getFlavorMetricsForStyle(category, style) ??
    FLAVOR_METRICS_BY_CATEGORY[category]
  );
}
