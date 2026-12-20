import { expect, test } from "@playwright/test";

test.describe("認証導線と保護ルートのガード", () => {
  test("未ログイン時に保護ルートは /login?next=... へリダイレクトされる", async ({
    page,
  }) => {
    for (const target of [
      "/records",
      "/records/new",
      "/settings/profile",
      "/settings/account",
    ]) {
      await page.goto(target);
      await page.waitForURL(
        (url) =>
          url.pathname === "/login" && url.searchParams.get("next") === target,
        { timeout: 10_000 },
      );
      await expect(page.getByRole("heading", { name: "ログイン" })).toBeVisible();
    }
  });

  test("ログイン・新規登録・パスワード再設定ページの主要要素を確認できる", async ({
    page,
  }) => {
    await page.goto("/login");
    await expect(
      page.getByRole("link", { name: "パスワードをお忘れですか？" }),
    ).toHaveAttribute("href", "/forgot-password");

    await page.goto("/signup");
    const passwordInput = page.getByLabel("パスワード");
    await expect(passwordInput).toHaveAttribute("minlength", "8");
    await expect(page.getByRole("link", { name: "利用規約" }).first()).toBeVisible();
    await expect(
      page.getByRole("link", { name: "プライバシーポリシー" }).first(),
    ).toBeVisible();

    await page.goto("/forgot-password");
    await expect(
      page.getByRole("heading", { name: "パスワード再設定" }),
    ).toBeVisible();

    await page.goto("/reset-password");
    await expect(
      page.getByText(/無効か、有効期限が切れています/),
    ).toBeVisible();
  });
});
