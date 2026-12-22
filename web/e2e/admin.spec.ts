import { test, expect } from "@playwright/test";

// Merchant-side flows: team roles, theme editing, marketing.

async function login(page: import("@playwright/test").Page, email: string, password: string) {
  await page.goto("/login");
  await page.fill('input[name="email"]', email);
  await page.fill('input[name="password"]', password);
  await page.click('button[type="submit"]');
  await page.waitForURL(/\/admin$/);
}

test.describe("merchant admin", () => {
  test("theme editor changes the storefront hero", async ({ page }) => {
    await login(page, "demo@noobshop.dev", "demo12345");
    await page.goto("/admin/theme");
    await page.getByRole("link", { name: /首页/ }).first().click();
    await page.waitForURL(/\/admin\/theme\//);
    // Select the hero section and change the English heading.
    await page.locator("button").filter({ hasText: /^主视觉/ }).first().click();
    const heading = page.locator("aside").last().locator("label").filter({ hasText: "标题" }).locator("input").first();
    const unique = `E2E hero ${Date.now()}`;
    await heading.fill(unique);
    await page.getByRole("button", { name: "保存并发布" }).click();
    await expect(page.getByText("主题已发布")).toBeVisible();
    await page.goto("/");
    await expect(page.getByRole("heading", { name: unique })).toBeVisible();
  });

  test("storefront newsletter subscription reaches the admin", async ({ page }) => {
    const email = `sub-${Date.now()}@example.com`;
    await page.goto("/");
    await page.locator('input[placeholder="you@example.com"]').first().fill(email);
    await page.getByRole("button", { name: "Subscribe" }).first().click();
    await page.waitForTimeout(1500);
    await login(page, "demo@noobshop.dev", "demo12345");
    await page.goto("/admin/marketing/subscribers");
    await expect(page.getByText(email)).toBeVisible();
  });

  test("discount code is created and applied at checkout", async ({ page }) => {
    const code = `E2E${Date.now() % 100000}`;
    await login(page, "demo@noobshop.dev", "demo12345");
    await page.goto("/admin/marketing/discounts");
    // The create form is collapsed by default; expand it first.
    await page.getByRole("button", { name: /新建折扣码/ }).click();
    await page.fill('input[name="code"]', code);
    await page.getByRole("button", { name: "创建" }).click();
    await expect(page.getByText("折扣码已创建")).toBeVisible();

    // Buy something with the code.
    await page.goto("/products/ceramic-mug");
    await page.getByRole("button", { name: "Add to cart" }).click();
    await expect(page.getByText("Added to cart")).toBeVisible();
    await page.goto("/cart");
    await page.fill('input[name="code"]', code);
    await page.getByRole("button", { name: "应用" }).click();
    await expect(page.getByText(`Discount ${code} applied`)).toBeVisible();
    await page.goto("/checkout");
    await page.fill('input[name="email"]', "discount-buyer@example.com");
    await page.fill('input[name="firstName"]', "Dee");
    await page.fill('input[name="lastName"]', "Buyer");
    await page.fill('input[name="address1"]', "2 Main St");
    await page.fill('input[name="city"]', "Austin");
    await page.fill('input[name="postalCode"]', "73301");
    await page.getByRole("button", { name: /Place order|Continue to payment/ }).click();
    await page.waitForURL(/\/checkout\/thanks/);
    await expect(page.getByRole("heading", { name: "Thank you!" })).toBeVisible();
  });

  test("checkout adds exclusive tax on top of prices", async ({ page }) => {
    test.skip(!process.env.DATABASE_URL, "needs DATABASE_URL to assert the stored tax");
    const postgres = (await import("postgres")).default;
    const sql = postgres(process.env.DATABASE_URL!, { max: 1 });
    const setTaxRate = async (rate: string) => {
      await page.goto("/admin/settings/taxes");
      await page.fill('input[name="defaultRate"]', rate);
      const included = page.locator('input[name="taxIncluded"]');
      if (await included.isChecked()) await included.uncheck();
      await page.getByRole("button", { name: "保存" }).click();
      await expect(page.getByText("税费设置已保存")).toBeVisible();
    };
    try {
      await login(page, "demo@noobshop.dev", "demo12345");
      await setTaxRate("10");

      await page.goto("/products/linen-tote");
      await page.getByRole("button", { name: "Add to cart" }).click();
      await expect(page.getByText("Added to cart")).toBeVisible();
      await page.goto("/checkout");
      await page.fill('input[name="email"]', "tax-buyer@example.com");
      await page.fill('input[name="firstName"]', "Alex");
      await page.fill('input[name="lastName"]', "Buyer");
      await page.fill('input[name="address1"]', "1 Main St");
      await page.fill('input[name="city"]', "Austin");
      await page.fill('input[name="postalCode"]', "73301");
      await page.getByRole("button", { name: /Place order|Continue to payment/ }).click();
      await page.waitForURL(/\/checkout\/thanks/);

      // $38.00 tote + 10% tax ($3.80) + $5.00 US shipping = $46.80.
      const rows = await sql`SELECT tax_cents, total_cents FROM orders WHERE email = 'tax-buyer@example.com' ORDER BY placed_at DESC LIMIT 1`;
      expect(Number(rows[0].tax_cents)).toBe(380);
      expect(Number(rows[0].total_cents)).toBe(4680);
    } finally {
      await setTaxRate("0").catch(() => {});
      await sql.end();
    }
  });
});

test.describe("team roles", () => {
  test("support role cannot open product management", async ({ page }) => {
    // Register a fresh staff account through the public signup, then the demo
    // merchant invites it as support.
    const email = `support-${Date.now()}@example.com`;
    await page.goto("/register");
    await page.fill('input[name="storeName"]', `Support store ${Date.now()}`);
    await page.fill('input[name="email"]', email);
    await page.fill('input[name="password"]', "support12345");
    await page.getByRole("button", { name: "创建店铺" }).click();
    await page.waitForURL(/\/admin$/);

    await page.getByRole("button", { name: "退出" }).first().click().catch(async () => {
      await page.goto("/login");
    });
    await page.waitForTimeout(500);
    await login(page, "demo@noobshop.dev", "demo12345");
    await page.goto("/admin/settings/staff");
    await page.fill('input[name="email"]', email);
    // Scope to the invite form: the members table above also has
    // select[name="role"] controls (per-member role changes).
    await page.locator("form", { hasText: "添加成员" }).locator('select[name="role"]').selectOption("support");
    await page.getByRole("button", { name: "添加" }).click();
    await expect(page.getByText("已添加成员")).toBeVisible();

    // Switch to the support account.
    await page.getByRole("button", { name: "退出" }).first().click();
    await page.waitForURL(/\/login|\/admin\/login/).catch(() => {});
    await login(page, email, "support12345");
    // The fresh account's own store is active; switch to the demo store via
    // the store switcher, where this user is support.
    await page.goto("/admin");
    // The layout renders the store switcher twice (sidebar + mobile header).
    const switcher = page.locator('select[name="storeId"]:visible').first();
    if (await switcher.count()) {
      const options = await switcher.locator("option").allTextContents();
      const demoIndex = options.findIndex((o) => o.includes("Aurora"));
      if (demoIndex >= 0) {
        await switcher.selectOption({ index: demoIndex });
        await page.waitForTimeout(1500);
      }
    }
    await page.goto("/admin/products");
    // Support lacks the products permission: redirected with a notice.
    await expect(page.getByText(/没有访问/)).toBeVisible();
  });
});
