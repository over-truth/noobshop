import { test, expect } from "@playwright/test";

test("theme editor saves and the storefront updates", async ({ page }) => {
  await page.goto("/login");
  await page.fill('input[name="email"]', "demo@noobshop.dev");
  await page.fill('input[name="password"]', "demo12345");
  await page.click('button[type="submit"]');
  await page.waitForURL(/\/admin$/);
  await page.goto("/admin/theme");
  await page.getByRole("link", { name: /首页/ }).first().click();
  await page.waitForURL(/\/admin\/theme\//);
  await page.locator("button").filter({ hasText: /^主视觉/ }).first().click();
  const unique = `E2E hero ${Date.now()}`;
  await page.locator("aside").last().locator("label").filter({ hasText: "标题" }).locator("input").first().fill(unique);
  await page.getByRole("button", { name: "保存并发布" }).click();
  await expect(page.getByText("主题已发布")).toBeVisible();
  await page.goto("/");
  await expect(page.getByRole("heading", { name: unique })).toBeVisible();
});
