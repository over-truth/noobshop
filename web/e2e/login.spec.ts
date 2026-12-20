import { test, expect } from "@playwright/test";

// Minimal reproduction of the hanging login.
test("login navigates to the admin", async ({ page }) => {
  const started = Date.now();
  page.on("console", (msg) => console.log("console:", msg.type(), msg.text().slice(0, 200)));
  page.on("requestfailed", (req) => console.log("requestfailed:", req.url(), req.failure()?.errorText));
  page.on("response", (res) => {
    if (res.url().includes("/login") || res.url().includes("/admin")) console.log("response:", res.status(), res.url());
  });
  await page.goto("/login");
  await page.fill('input[name="email"]', "demo@noobshop.dev");
  await page.fill('input[name="password"]', "demo12345");
  await page.click('button[type="submit"]');
  await page.waitForURL(/\/admin$/, { timeout: 60_000 });
  console.log("navigated after", Date.now() - started, "ms");
  await expect(page.getByRole("heading", { name: "概览" })).toBeVisible();
});
