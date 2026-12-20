import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SakememRecord } from "@/lib/types/record";
import {
  clearRecordsSnapshot,
  loadRecordsSnapshot,
  saveRecordsSnapshot,
} from "./offline-snapshot";

function makeRecord(id: string): SakememRecord {
  return {
    id,
    user_id: "user-1",
    pair_id: null,
    created_at: "2026-12-20T00:00:00.000Z",
    date: "2026-12-20",
    category: "beer",
    name: `ビール ${id}`,
    producer: null,
    style: null,
    sub_info: null,
    place: null,
    rating: 4,
    flavor_metrics: {},
    comment: null,
    visibility: "private",
    hide_place_when_shared: true,
    image_path: null,
  };
}

describe("offline-snapshot", () => {
  const store = new Map<string, string>();

  beforeEach(() => {
    store.clear();
    vi.stubGlobal("window", {});
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => {
        store.set(key, value);
      },
      removeItem: (key: string) => {
        store.delete(key);
      },
    });
  });

  it("saves, loads, and clears user snapshot with max cap of 100 records", () => {
    const manyRecords = Array.from({ length: 120 }, (_, i) =>
      makeRecord(`r-${i}`),
    );
    saveRecordsSnapshot("user-1", manyRecords);

    const loaded = loadRecordsSnapshot("user-1");
    expect(loaded).not.toBeNull();
    expect(loaded?.records).toHaveLength(100);
    expect(loaded?.records[0]?.id).toBe("r-0");

    clearRecordsSnapshot("user-1");
    expect(loadRecordsSnapshot("user-1")).toBeNull();
  });
});
