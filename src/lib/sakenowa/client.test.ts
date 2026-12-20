import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { resetSakenowaCacheForTest, searchSakeBrands } from "./client";

function createFetchMock() {
  return vi.fn(async (input: string | URL | Request) => {
    const url = String(input);
    if (url.endsWith("/brands")) {
      return new Response(
        JSON.stringify({
          brands: [
            { id: 1, name: "獺祭", breweryId: 10 },
            { id: 2, name: "而今", breweryId: 20 },
          ],
        }),
        { status: 200 },
      );
    }
    if (url.endsWith("/breweries")) {
      return new Response(
        JSON.stringify({
          breweries: [
            { id: 10, name: "旭酒造" },
            { id: 20, name: "木屋正酒造" },
          ],
        }),
        { status: 200 },
      );
    }
    return new Response("Not Found", { status: 404 });
  });
}

describe("searchSakeBrands", () => {
  beforeEach(() => {
    resetSakenowaCacheForTest();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("returns empty array for blank queries without fetching", async () => {
    const fetchMock = createFetchMock();
    vi.stubGlobal("fetch", fetchMock);

    expect(await searchSakeBrands("   ")).toEqual([]);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("matches by brand and brewery name and deduplicates concurrent fetches", async () => {
    const fetchMock = createFetchMock();
    vi.stubGlobal("fetch", fetchMock);

    const [byBrand, byBrewery] = await Promise.all([
      searchSakeBrands("獺祭"),
      searchSakeBrands("木屋正"),
    ]);

    expect(byBrand).toEqual([
      { brandId: 1, brandName: "獺祭", breweryName: "旭酒造" },
    ]);
    expect(byBrewery).toEqual([
      { brandId: 2, brandName: "而今", breweryName: "木屋正酒造" },
    ]);
    // 2エンドポイント（brands / breweries）が1セットのみ呼ばれること
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("resets in-flight state after failure so subsequent calls can retry", async () => {
    const failingFetch = vi
      .fn()
      .mockResolvedValueOnce(new Response("err", { status: 500 }))
      .mockResolvedValueOnce(new Response("err", { status: 500 }));
    vi.stubGlobal("fetch", failingFetch);

    await expect(searchSakeBrands("獺祭")).rejects.toThrow();

    const okFetch = createFetchMock();
    vi.stubGlobal("fetch", okFetch);
    const result = await searchSakeBrands("獺祭");
    expect(result).toHaveLength(1);
    expect(okFetch).toHaveBeenCalledTimes(2);
  });

  it("ranks exact matches ahead of prefix, brand includes, and brewery includes", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: string | URL | Request) => {
        const url = String(input);
        if (url.endsWith("/brands")) {
          return new Response(
            JSON.stringify({
              brands: [
                { id: 1, name: "別の銘柄", breweryId: 10 },
                { id: 2, name: "シン・新政", breweryId: 20 },
                { id: 3, name: "新政 No.6", breweryId: 20 },
                { id: 4, name: "新政", breweryId: 20 },
              ],
            }),
            { status: 200 },
          );
        }
        return new Response(
          JSON.stringify({
            breweries: [
              { id: 10, name: "新政関連酒造" },
              { id: 20, name: "テスト酒造" },
            ],
          }),
          { status: 200 },
        );
      }),
    );

    const results = await searchSakeBrands("新政");
    expect(results.map((item) => item.brandName)).toEqual([
      "新政",
      "新政 No.6",
      "シン・新政",
      "別の銘柄",
    ]);
  });
});
