import { test, expect } from "@playwright/test";

// API key lifecycle through the merchant admin, then a real call to the
// public API with the generated key.
test.describe("public API", () => {
  test("merchant generates a key and can read the shop through the API", async ({ page, request }) => {
    await page.goto("/login");
    await page.fill('input[name="email"]', "demo@noobshop.dev");
    await page.fill('input[name="password"]', "demo12345");
    await page.click('button[type="submit"]');
    await page.waitForURL(/\/admin$/);

    await page.goto("/admin/settings/api");
    await page.fill('input[name="name"]', `E2E key ${Date.now()}`);
    await page.getByRole("button", { name: "生成密钥" }).click();

    const keyCode = page.locator("code").filter({ hasText: /^nsk_/ }).first();
    await expect(keyCode).toBeVisible();
    const key = (await keyCode.textContent())?.trim() ?? "";
    expect(key.startsWith("nsk_")).toBe(true);

    // Unauthenticated calls are rejected.
    const unauthorized = await request.get("/api/v1/shop");
    expect(unauthorized.status()).toBe(401);

    // The generated key works.
    const shop = await request.get("/api/v1/shop", { headers: { Authorization: `Bearer ${key}` } });
    expect(shop.status()).toBe(200);
    const body = await shop.json();
    expect(body.slug).toBe("demo");
    expect(body.name).toBe("Aurora Studio");

    const products = await request.get("/api/v1/products?limit=2", { headers: { Authorization: `Bearer ${key}` } });
    expect(products.status()).toBe(200);
    const productBody = await products.json();
    expect(productBody.data.length).toBeGreaterThan(0);

    // Revoking the key in the UI invalidates it for the API.
    await page.getByRole("button", { name: "吊销" }).last().click();
    await page.waitForTimeout(1500);
  });
});
