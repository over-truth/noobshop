import { test, expect, type BrowserContext } from "@playwright/test";

// End-to-end: storefront browse -> add to cart -> guest checkout -> order in
// the merchant admin. Runs against the seeded demo store.

const ADMIN_STORE_ID = process.env.E2E_STORE_ID ?? "";

async function loginAsDemo(page: import("@playwright/test").Page) {
  await page.goto("/login");
  await page.fill('input[name="email"]', "demo@noobshop.dev");
  await page.fill('input[name="password"]', "demo12345");
  await page.click('button[type="submit"]');
  await page.waitForURL(/\/admin$/);
}

test.describe("storefront checkout", () => {
  test("guest can buy a product and the merchant sees the order", async ({ page }) => {
    // 1. Browse the storefront.
    await page.goto("/");
    await expect(page.getByRole("link", { name: /Linen Tote/ }).first()).toBeVisible();
    await page.goto("/products/linen-tote");
    await expect(page.getByRole("heading", { name: "Linen Tote" })).toBeVisible();

    // 2. Add to cart.
    await page.getByRole("button", { name: "Add to cart" }).click();
    await expect(page.getByText("Added to cart")).toBeVisible();

    // 3. Cart contains the item.
    await page.goto("/cart");
    await expect(page.getByText("Linen Tote", { exact: false }).first()).toBeVisible();

    // 4. Checkout with shipping details.
    await page.goto("/checkout");
    await page.fill('input[name="email"]', "buyer@example.com");
    await page.fill('input[name="firstName"]', "Alex");
    await page.fill('input[name="lastName"]', "Buyer");
    await page.fill('input[name="address1"]', "1 Main St");
    await page.fill('input[name="city"]', "Austin");
    await page.fill('input[name="postalCode"]', "73301");
    await page.getByRole("button", { name: /Place order|Continue to payment/ }).click();

    // 5. Thank-you page confirms the order.
    await page.waitForURL(/\/checkout\/thanks/);
    await expect(page.getByRole("heading", { name: "Thank you!" })).toBeVisible();
    await expect(page.getByText(/is confirmed/)).toBeVisible();

    // 6. The merchant sees it in the admin.
    await loginAsDemo(page);
    await page.goto("/admin/orders");
    await expect(page.getByText("buyer@example.com").first()).toBeVisible();
  });

  test("admin can create a product and it appears on the storefront", async ({ page }) => {
    await loginAsDemo(page);
    await page.goto("/admin/products/new");
    const slug = `e2e-product-${Date.now()}`;
    await page.locator('input[placeholder="如：Aurora Studio"]').first().waitFor({ state: "detached" }).catch(() => {});
    // Title (EN)
    const titleInputs = page.locator("section").filter({ hasText: "基本信息" }).locator("input");
    await titleInputs.nth(0).fill("E2E Widget");
    await page.locator('input[placeholder="https://..."]').first().waitFor({ state: "detached" }).catch(() => {});
    // Slug
    const slugInput = page.locator("section").filter({ hasText: "基本信息" }).locator('input').nth(2);
    await slugInput.fill(slug);
    await page.locator("section").filter({ hasText: "基本信息" }).locator("select").selectOption("active");
    // One variant row with a price (expand the optional columns first).
    await page.getByRole("button", { name: /更多字段/ }).click();
    await page.getByRole("button", { name: "添加规格" }).last().click();
    const variantRow = page.locator("section").filter({ hasText: "价格与库存" }).locator("tbody tr").first();
    await variantRow.locator("input").nth(2).fill("19.99");
    await variantRow.locator("input").nth(5).fill("5");
    await page.getByRole("button", { name: "保存商品" }).click();
    await page.waitForURL(/\/admin\/products$/, { timeout: 60_000 });
    // Storefront shows it.
    await page.goto(`/products/${slug}`);
    await expect(page.getByRole("heading", { name: "E2E Widget" })).toBeVisible();
  });

  test("store stops accepting orders after the trial expires", async ({ page }) => {
    test.skip(!process.env.DATABASE_URL, "needs DATABASE_URL to expire the trial");
    const postgres = (await import("postgres")).default;
    const sql = postgres(process.env.DATABASE_URL!, { max: 1 });
    const [original] = await sql`SELECT trial_ends_at FROM stores WHERE slug = 'demo'`;
    try {
      await sql`UPDATE stores SET trial_ends_at = now() - interval '1 day' WHERE slug = 'demo'`;

      await page.goto("/products/linen-tote");
      await page.getByRole("button", { name: "Add to cart" }).click();
      await expect(page.getByText("Added to cart")).toBeVisible();
      await page.goto("/checkout");
      await page.fill('input[name="email"]', "gate-buyer@example.com");
      await page.fill('input[name="firstName"]', "Alex");
      await page.fill('input[name="lastName"]', "Buyer");
      await page.fill('input[name="address1"]', "1 Main St");
      await page.fill('input[name="city"]', "Austin");
      await page.fill('input[name="postalCode"]', "73301");
      await page.getByRole("button", { name: /Place order|Continue to payment/ }).click();
      await expect(page.getByText(/not accepting new orders/)).toBeVisible();
    } finally {
      await sql`UPDATE stores SET trial_ends_at = ${original.trial_ends_at} WHERE slug = 'demo'`;
      await sql.end();
    }
  });
});
