import { describe, expect, it, vi } from "vitest";
import type { AppSupabaseClient } from "@/lib/supabase/database.types";
import type { SakememRecord } from "@/lib/types/record";
import {
  deleteRecordWithPairCleanupRpc,
  getRecordsCursor,
  linkRecordPairRpc,
  unlinkRecordPairRpc,
} from "./repository";

function createRecord(overrides: Partial<SakememRecord>): SakememRecord {
  return {
    id: "00000000-0000-0000-0000-000000000001",
    user_id: "user-1",
    pair_id: "pair-1",
    created_at: "2026-08-28T12:00:00.000Z",
    date: "2026-08-28",
    category: "japanese-sake",
    name: "テスト銘柄",
    producer: null,
    style: null,
    sub_info: null,
    place: null,
    rating: 4,
    flavor_metrics: {},
    comment: null,
    visibility: "private",
    hide_place_when_shared: false,
    ...overrides,
  };
}

function createMockRpcSupabase(result: {
  data: SakememRecord[] | null;
  error: { code?: string; message?: string } | null;
}) {
  const rpc = vi.fn().mockResolvedValue(result);
  return {
    supabase: { rpc } as unknown as AppSupabaseClient,
    rpc,
  };
}

describe("records pagination cursor", () => {
  it("contains every stable ordering key", () => {
    const record = createRecord({});
    expect(getRecordsCursor(record)).toEqual({
      id: record.id,
      date: record.date,
      created_at: record.created_at,
    });
  });
});

describe("pair RPC wrappers", () => {
  it("calls link_record_pair RPC and returns updated records", async () => {
    const expected = [
      createRecord({ id: "drink-1" }),
      createRecord({ id: "food-1", category: "food", name: "枝豆" }),
    ];
    const { supabase, rpc } = createMockRpcSupabase({
      data: expected,
      error: null,
    });

    const result = await linkRecordPairRpc(supabase, "drink-1", "food-1");

    expect(rpc).toHaveBeenCalledWith("link_record_pair", {
      p_record_id: "drink-1",
      p_partner_id: "food-1",
    });
    expect(result).toEqual(expected);
  });

  it("propagates domain error messages from RPC (P0001 / P0002)", async () => {
    const { supabase } = createMockRpcSupabase({
      data: null,
      error: {
        code: "P0001",
        message: "お酒とおつまみのみペアにできます。",
      },
    });

    await expect(
      linkRecordPairRpc(supabase, "drink-1", "drink-2"),
    ).rejects.toThrow("お酒とおつまみのみペアにできます。");
  });

  it("uses fallback message for unknown RPC errors", async () => {
    const { supabase } = createMockRpcSupabase({
      data: null,
      error: { code: "XX000", message: "internal database error" },
    });

    await expect(unlinkRecordPairRpc(supabase, "drink-1")).rejects.toThrow(
      "ペアの解除に失敗しました。",
    );
  });

  it("calls delete_record_with_pair_cleanup RPC and returns remaining records", async () => {
    const remaining = [
      createRecord({
        id: "food-1",
        category: "food",
        pair_id: null,
        name: "枝豆",
      }),
    ];
    const { supabase, rpc } = createMockRpcSupabase({
      data: remaining,
      error: null,
    });

    const result = await deleteRecordWithPairCleanupRpc(supabase, "drink-1");

    expect(rpc).toHaveBeenCalledWith("delete_record_with_pair_cleanup", {
      p_record_id: "drink-1",
    });
    expect(result).toEqual(remaining);
  });
});
