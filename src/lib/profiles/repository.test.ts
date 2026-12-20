import { describe, expect, it, vi } from "vitest";
import type { AppSupabaseClient } from "@/lib/supabase/database.types";
import { insertProfile, isUsernameAvailable } from "./repository";

describe("isUsernameAvailable", () => {
  it("calls check_username_available RPC with p_username only", async () => {
    const rpc = vi.fn().mockResolvedValue({ data: true, error: null });
    const supabase = { rpc } as unknown as AppSupabaseClient;

    const available = await isUsernameAvailable(supabase, "genbu");

    expect(rpc).toHaveBeenCalledWith("check_username_available", {
      p_username: "genbu",
    });
    expect(available).toBe(true);
  });

  it("throws Japanese error when RPC fails", async () => {
    const rpc = vi.fn().mockResolvedValue({
      data: null,
      error: { code: "42501", message: "permission denied" },
    });
    const supabase = { rpc } as unknown as AppSupabaseClient;

    await expect(isUsernameAvailable(supabase, "genbu")).rejects.toThrow(
      "ユーザー名の確認に失敗しました。",
    );
  });
});

describe("insertProfile", () => {
  it("maps unique violation (23505) to duplicate username message", async () => {
    const single = vi.fn().mockResolvedValue({
      data: null,
      error: { code: "23505", message: "duplicate key" },
    });
    const select = vi.fn(() => ({ single }));
    const insert = vi.fn(() => ({ select }));
    const from = vi.fn(() => ({ insert }));
    const supabase = { from } as unknown as AppSupabaseClient;

    await expect(
      insertProfile(supabase, "user-1", {
        username: "genbu",
        display_name: "Genbu",
      }),
    ).rejects.toThrow("このユーザー名は使用されています。");
  });
});
