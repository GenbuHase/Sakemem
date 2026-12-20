import { expect, test } from "@playwright/test";

test.describe("ダークモードとセキュリティヘッダー", () => {
  test("color-scheme が既定値および localStorage 設定に追従し meta が重複しない", async ({
    page,
  }) => {
    await page.goto("/");
    const meta = page.locator('meta[name="color-scheme"]');
    await expect(meta).toHaveCount(1);
    await expect(meta).toHaveAttribute("content", "light dark");

    await page.evaluate(() => localStorage.setItem("color-scheme", "dark"));
    await page.reload();
    await expect(meta).toHaveCount(1);
    await expect(page.locator("html")).toHaveAttribute("data-color-scheme", "dark");
    const darkScheme = await page.evaluate(
      () => getComputedStyle(document.documentElement).colorScheme,
    );
    expect(darkScheme).toBe("dark");

    await page.evaluate(() => localStorage.setItem("color-scheme", "light"));
    await page.reload();
    await expect(meta).toHaveCount(1);
    await expect(page.locator("html")).toHaveAttribute("data-color-scheme", "light");
    const lightScheme = await page.evaluate(
      () => getComputedStyle(document.documentElement).colorScheme,
    );
    expect(lightScheme).toBe("light");
  });

  test("レスポンスに主要セキュリティヘッダーが付与される", async ({
    request,
  }) => {
    const response = await request.get("/");
    const headers = response.headers();

    expect(headers["x-frame-options"]).toBe("DENY");
    expect(headers["x-content-type-options"]).toBe("nosniff");
    expect(headers["referrer-policy"]).toBe("strict-origin-when-cross-origin");
    expect(headers["permissions-policy"]).toContain("camera=()");
  });
});
