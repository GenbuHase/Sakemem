import { expect, test } from "@playwright/test";

test.describe("公開ページと SEO エンドポイント", () => {
  test("トップページが主要導線・フッター・注意書きを表示する", async ({ page }) => {
    const response = await page.goto("/");
    expect(response?.status()).toBe(200);

    await expect(
      page.getByRole("heading", { name: "晩酌の記録を、ミニマルに。" }),
    ).toBeVisible();
    await expect(page.getByRole("link", { name: "ログイン" }).first()).toBeVisible();
    await expect(page.getByRole("link", { name: "新規登録" }).first()).toBeVisible();

    const footer = page.getByRole("contentinfo");
    await expect(footer.getByRole("link", { name: "更新情報" })).toBeVisible();
    await expect(footer.getByRole("link", { name: "利用規約" })).toBeVisible();
    await expect(
      footer.getByRole("link", { name: "プライバシーポリシー" }),
    ).toBeVisible();
    await expect(footer).toContainText("20歳未満の飲酒は法律で禁じられています");
  });

  test("更新情報・利用規約・プライバシーポリシーが未ログインで閲覧できる", async ({
    page,
  }) => {
    await page.goto("/changelog");
    await expect(
      page.getByRole("heading", { name: "更新情報", exact: true }),
    ).toBeVisible();
    await expect(page.getByText("alpha-0.6.4")).toBeVisible();

    await page.goto("/terms");
    await expect(page.getByRole("heading", { name: "利用規約" })).toBeVisible();
    await expect(
      page.getByRole("heading", { name: /運営者情報・お問い合わせ・通報窓口/ }),
    ).toBeVisible();

    await page.goto("/privacy");
    await expect(
      page.getByRole("heading", { name: "プライバシーポリシー" }),
    ).toBeVisible();
  });

  test("robots.txt・sitemap.xml・404 ページが正しいステータスを返す", async ({
    request,
    page,
  }) => {
    const robots = await request.get("/robots.txt");
    expect(robots.status()).toBe(200);
    const robotsText = await robots.text();
    expect(robotsText).toContain("Disallow: /records");
    expect(robotsText).toContain("Sitemap:");

    const sitemap = await request.get("/sitemap.xml");
    expect(sitemap.status()).toBe(200);
    const sitemapText = await sitemap.text();
    expect(sitemapText).toContain("/changelog");
    expect(sitemapText).toContain("/terms");
    expect(sitemapText).toContain("/privacy");

    const notFound = await page.goto("/this-page-does-not-exist");
    expect(notFound?.status()).toBe(404);
    await expect(
      page.getByRole("heading", { name: "ページが見つかりません" }),
    ).toBeVisible();
  });
});
