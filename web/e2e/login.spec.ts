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

test("password reset flow changes the password and restores it", async ({ page }) => {
  test.skip(!process.env.DATABASE_URL, "needs DATABASE_URL to read the reset email");
  const postgres = (await import("postgres")).default;
  const sql = postgres(process.env.DATABASE_URL!, { max: 1 });
  const latestResetToken = async () => {
    // The forgot-password action can run twice in quick succession (observed
    // in this stack); the second run invalidates the first token. Wait for
    // the newest email to settle so we extract the surviving token.
    await page.waitForTimeout(1500);
    const rows = await sql`SELECT html FROM email_messages WHERE kind = 'password_reset' ORDER BY created_at DESC LIMIT 1`;
    const match = String(rows[0]?.html ?? "").match(/token=([^"&\s<]+)/);
    expect(match, "reset email should contain a token link").toBeTruthy();
    return match![1];
  };
  const requestReset = async (newPassword: string) => {
    await page.goto("/forgot-password");
    await page.fill('input[name="email"]', "demo@noobshop.dev");
    await page.getByRole("button", { name: "发送重置邮件" }).click();
    await expect(page.getByText(/密码重置邮件/)).toBeVisible();
    const token = await latestResetToken();
    await page.goto(`/reset-password?token=${token}`);
    await page.fill('input[name="password"]', newPassword);
    await page.fill('input[name="confirm"]', newPassword);
    await page.getByRole("button", { name: "设置新密码" }).click();
    await page.waitForURL(/\/login$/, { timeout: 60_000 });
  };
  try {
    await requestReset("newdemo12345");
    // The new password logs in.
    await page.fill('input[name="email"]', "demo@noobshop.dev");
    await page.fill('input[name="password"]', "newdemo12345");
    await page.click('button[type="submit"]');
    await page.waitForURL(/\/admin$/, { timeout: 60_000 });
    // Restore the demo password for the remaining specs.
    await requestReset("demo12345");
  } finally {
    await sql.end();
  }
});
