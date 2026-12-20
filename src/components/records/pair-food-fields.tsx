"use client";

import type { FlavorMetrics } from "@/lib/types/record";
import { Button } from "@/components/ui/button";
import { RecordCoreFields } from "./record-core-fields";

type PairFoodFieldsProps = {
  index: number;
  required?: boolean;
  onRemove?: () => void;
  nameSuggestions?: readonly string[];
  defaultName?: string;
  defaultSubInfo?: string;
  defaultRating?: number | null;
  defaultComment?: string;
  defaultFlavorMetrics?: FlavorMetrics;
};

export function PairFoodFields({
  index,
  required = false,
  onRemove,
  nameSuggestions,
  defaultName,
  defaultSubInfo,
  defaultRating,
  defaultComment,
  defaultFlavorMetrics,
}: PairFoodFieldsProps) {
  return (
    <div className="space-y-4 rounded-lg border border-zinc-200 bg-white p-4">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-sm font-semibold text-zinc-900">
          おつまみ {index + 1}
        </h3>
        {onRemove ? (
          <Button type="button" variant="ghost" size="sm" onClick={onRemove}>
            削除
          </Button>
        ) : null}
      </div>

      <RecordCoreFields
        prefix={`pair_${index}`}
        category="food"
        nameRequired={required}
        nameLabel="おつまみの名前"
        namePlaceholder="枝豆、焼き鳥 など"
        subInfoLabel="補助情報"
        subInfoPlaceholder="ジャンル、調理法 など"
        nameSuggestions={nameSuggestions}
        defaultName={defaultName}
        defaultSubInfo={defaultSubInfo}
        defaultRating={defaultRating}
        defaultComment={defaultComment}
        defaultFlavorMetrics={defaultFlavorMetrics}
      />
    </div>
  );
}
