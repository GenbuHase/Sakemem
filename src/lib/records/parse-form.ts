import { isFoodCategory } from "@/lib/constants/categories";
import {
  hasDrinkStyles,
  parseDrinkStyle,
} from "@/lib/constants/drink-styles";
import { getFlavorMetricDefs } from "@/lib/constants/flavor-metrics";
import {
  RECORD_CATEGORIES,
  RECORD_VISIBILITIES,
  type FlavorMetrics,
  type RecordCategory,
  type RecordVisibility,
} from "@/lib/types/record";
import type { RecordWritePayload } from "./repository";

const MIN_RATING = 1;
const MAX_RATING = 5;
const ISO_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

export const RECORD_FIELD_MAX_LENGTHS = {
  name: 120,
  producer: 120,
  sub_info: 200,
  place: 120,
  comment: 2000,
} as const;

export function validateRecordPayloadLengths(
  payload: Pick<
    RecordWritePayload,
    "name" | "producer" | "sub_info" | "place" | "comment"
  >,
  labelPrefix = "",
): string | null {
  const prefix = labelPrefix ? `${labelPrefix}の` : "";
  if (payload.name.length > RECORD_FIELD_MAX_LENGTHS.name) {
    return `${prefix}名前は${RECORD_FIELD_MAX_LENGTHS.name}文字以内で入力してください。`;
  }
  if (
    payload.producer &&
    payload.producer.length > RECORD_FIELD_MAX_LENGTHS.producer
  ) {
    return `${prefix}蔵元・メーカーは${RECORD_FIELD_MAX_LENGTHS.producer}文字以内で入力してください。`;
  }
  if (
    payload.sub_info &&
    payload.sub_info.length > RECORD_FIELD_MAX_LENGTHS.sub_info
  ) {
    return `${prefix}補助情報は${RECORD_FIELD_MAX_LENGTHS.sub_info}文字以内で入力してください。`;
  }
  if (payload.place && payload.place.length > RECORD_FIELD_MAX_LENGTHS.place) {
    return `場所は${RECORD_FIELD_MAX_LENGTHS.place}文字以内で入力してください。`;
  }
  if (
    payload.comment &&
    payload.comment.length > RECORD_FIELD_MAX_LENGTHS.comment
  ) {
    return `${prefix}メモは${RECORD_FIELD_MAX_LENGTHS.comment}文字以内で入力してください。`;
  }
  return null;
}

export function isValidRecordDate(value: string): boolean {
  const match = ISO_DATE_PATTERN.exec(value);
  if (!match) return false;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;

  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

export function parseString(formData: FormData, fieldName: string): string {
  return String(formData.get(fieldName) ?? "").trim();
}

export function parseOptionalText(
  formData: FormData,
  fieldName: string,
): string | null {
  return parseString(formData, fieldName) || null;
}

export function parseOptionalRating(
  formData: FormData,
  fieldName: string,
): number | null {
  const raw = formData.get(fieldName);
  if (raw === null || raw === "") return null;

  const value = Number(raw);
  if (Number.isInteger(value) && value >= MIN_RATING && value <= MAX_RATING) {
    return value;
  }

  return null;
}

export function parseRecordStyle(
  formData: FormData,
  prefix: string,
  category: RecordCategory,
): string | null {
  if (!hasDrinkStyles(category)) {
    return null;
  }

  return parseDrinkStyle(category, formData.get(`${prefix}_style`));
}

export function parseFlavorMetrics(
  formData: FormData,
  prefix: string,
  category: RecordCategory,
  resolvedStyle?: string | null,
): FlavorMetrics {
  const metrics: FlavorMetrics = {};
  const style =
    resolvedStyle !== undefined
      ? resolvedStyle
      : parseRecordStyle(formData, prefix, category);

  for (const { key } of getFlavorMetricDefs(category, style)) {
    const raw = formData.get(`${prefix}_flavor_${key}`);
    if (raw === null || raw === "") continue;

    const value = Number(raw);
    if (Number.isInteger(value) && value >= MIN_RATING && value <= MAX_RATING) {
      metrics[key] = value;
    }
  }

  return metrics;
}

export function parseRecordCategory(value: string): RecordCategory | null {
  return RECORD_CATEGORIES.includes(value as RecordCategory)
    ? (value as RecordCategory)
    : null;
}

export function parsePlace(formData: FormData): string | null {
  return parseOptionalText(formData, "place");
}

export function parseRecordVisibility(
  formData: FormData,
): RecordVisibility {
  const raw = parseString(formData, "visibility");
  if (RECORD_VISIBILITIES.includes(raw as RecordVisibility)) {
    return raw as RecordVisibility;
  }
  return "private";
}

export function parseHidePlaceWhenShared(formData: FormData): boolean {
  return formData.get("hide_place_when_shared") === "on";
}

/**
 * フォームから 1 件分のレコード書き込みペイロードを構築する。
 */
export function parseRecordWritePayload(
  formData: FormData,
  options: {
    prefix: string;
    date: string;
    category: RecordCategory;
    name: string;
    place?: string | null;
  },
): RecordWritePayload {
  const { prefix, date, category, name, place } = options;
  const style = parseRecordStyle(formData, prefix, category);

  return {
    date,
    category,
    name,
    producer: isFoodCategory(category)
      ? null
      : parseOptionalText(formData, `${prefix}_producer`),
    style,
    sub_info: parseOptionalText(formData, `${prefix}_sub_info`),
    place: place !== undefined ? place : parsePlace(formData),
    rating: parseOptionalRating(formData, `${prefix}_rating`),
    flavor_metrics: parseFlavorMetrics(formData, prefix, category, style),
    comment: parseOptionalText(formData, `${prefix}_comment`),
    visibility: parseRecordVisibility(formData),
    hide_place_when_shared: parseHidePlaceWhenShared(formData),
  };
}
