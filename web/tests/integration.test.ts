import { describe, expect, it } from "vitest";
import { createTestDb } from "@/lib/db/client";
import { withStore } from "@/lib/tenant";
import * as schema from "@/lib/db/schema";
import { sql } from "drizzle-orm";

// Integration tests run against a real embedded Postgres with the production
// migrations, including row-level security.
//
// The embedded default user is a superuser and bypasses RLS, so after creating
// a plain app role we switch the session to it with SET ROLE: from then on
// every statement is subject to the same RLS policies a hosted deployment uses.
async function setup() {
  const { client, db } = await createTestDb();
  await db.execute(sql`create role app_user`);
  await db.execute(sql`grant usage on schema public to app_user`);
  await db.execute(sql`grant select, insert, update, delete on all tables in schema public to app_user`);
  await db.execute(sql`grant execute on all functions in schema public to app_user`);
  await db.execute(sql`set role app_user`);
  const [storeA] = await db.insert(schema.stores).values({ name: "Store A", slug: "store-a" }).returning();
  const [storeB] = await db.insert(schema.stores).values({ name: "Store B", slug: "store-b" }).returning();
  return { client, db, storeA, storeB };
}

describe("multi-tenancy", () => {
  it("RLS hides rows from other tenants", async () => {
    const { client, storeA, storeB } = await setup();
    await withStore(storeA.id, (tx) => tx.insert(schema.products).values({ storeId: storeA.id, slug: "a-product", title: { en: "A" } }));
    await withStore(storeB.id, (tx) => tx.insert(schema.products).values({ storeId: storeB.id, slug: "b-product", title: { en: "B" } }));
    const seenByA = await withStore(storeA.id, (tx) => tx.select().from(schema.products));
    const seenByB = await withStore(storeB.id, (tx) => tx.select().from(schema.products));
    expect(seenByA.map((p) => p.slug)).toEqual(["a-product"]);
    expect(seenByB.map((p) => p.slug)).toEqual(["b-product"]);
    await client.close();
  });

  it("rejects inserting a row for another tenant", async () => {
    const { client, storeA, storeB } = await setup();
    await expect(
      withStore(storeA.id, (tx) => tx.insert(schema.products).values({ storeId: storeB.id, slug: "cross", title: {} })),
    ).rejects.toThrow();
    await client.close();
  });

  // Regression: queries must filter by store explicitly, not rely on RLS
  // alone — a DATABASE_URL pointing at the table owner or a superuser
  // bypasses RLS, and tenant data would leak across stores (this is how the
  // storefront once served another store's home page). These tests therefore
  // deliberately stay on the superuser connection (no SET ROLE).
  it("export and public API stay tenant-scoped even when RLS is bypassed", async () => {
    const { client, db } = await createTestDb();
    const [storeA] = await db.insert(schema.stores).values({ name: "Store A", slug: "store-a" }).returning();
    const [storeB] = await db.insert(schema.stores).values({ name: "Store B", slug: "store-b" }).returning();
    await db.insert(schema.products).values([
      { storeId: storeA.id, slug: "a-product", title: { en: "A" } },
      { storeId: storeB.id, slug: "b-product", title: { en: "B" } },
    ]);
    await db.insert(schema.orders).values([
      { storeId: storeA.id, number: 1001, email: "a@example.com" },
      { storeId: storeB.id, number: 1001, email: "b@example.com" },
    ]);

    const { exportStoreData } = await import("@/lib/export");
    const exported = await exportStoreData(storeA.id);
    expect(exported.products.map((p) => p.slug)).toEqual(["a-product"]);
    expect(exported.orders.map((o) => o.email)).toEqual(["a@example.com"]);
    expect(exported.customerEmails).toEqual(["a@example.com"]);

    const { api } = await import("@/lib/api");
    const listed = await api.listProducts(storeA.id, new URLSearchParams());
    expect(listed.data.map((p) => p.slug)).toEqual(["a-product"]);
    const orders = await api.listOrders(storeA.id, new URLSearchParams());
    expect(orders.data.map((o) => o.email)).toEqual(["a@example.com"]);
    await expect(api.getOrder(storeA.id, orders.data[0].id)).resolves.toMatchObject({ email: "a@example.com" });
    await client.close();
  });

  it("storefront lookup by slug works without a tenant context", async () => {
    const { client, db } = await setup();
    const result = await db.execute(sql`select * from noobshop_store_by_slug('store-a')`);
    expect(result.rows.length).toBe(1);
    expect((result.rows[0] as { slug: string }).slug).toBe("store-a");
    await client.close();
  });
});

describe("commerce rules", () => {
  it("applies percentage and fixed discounts with limits", async () => {
    const { discountEvaluation } = await import("@/lib/commerce-rules");
    expect(discountEvaluation({ kind: "percentage", value: 10 }, 2000)).toBe(200);
    expect(discountEvaluation({ kind: "fixed", value: 500 }, 2000)).toBe(500);
    expect(discountEvaluation({ kind: "fixed", value: 5000 }, 2000)).toBe(2000);
  });

  it("picks the cheapest applicable shipping rate", async () => {
    const { client, storeA } = await setup();
    const { pickShippingRate } = await import("@/lib/commerce");
    await withStore(storeA.id, async (tx) => {
      const [profile] = await tx.insert(schema.shippingProfiles).values({ storeId: storeA.id, name: "Default" }).returning();
      await tx.insert(schema.shippingRates).values([
        { storeId: storeA.id, profileId: profile.id, name: "US", countryCodes: ["US"], priceCents: 500 },
        { storeId: storeA.id, profileId: profile.id, name: "US over 50", countryCodes: ["US"], priceCents: 0, minSubtotalCents: 5000 },
        { storeId: storeA.id, profileId: profile.id, name: "World", countryCodes: ["*"], priceCents: 1200 },
      ]);
      const cheap = await pickShippingRate(tx, storeA.id, "US", 100, 6000);
      const world = await pickShippingRate(tx, storeA.id, "DE", 100, 1000);
      expect(cheap?.name).toBe("US over 50");
      expect(world?.name).toBe("World");
    });
    await client.close();
  });
});

describe("webhooks", () => {
  it("signs payloads and retries until success", async () => {
    const { deliverWebhook, signWebhook } = await import("@/lib/webhooks");
    let calls = 0;
    const fetcher = (async (_url: string, init: RequestInit) => {
      calls++;
      const body = init.body as string;
      const ts = Number((init.headers as Record<string, string>)["x-noobshop-timestamp"]);
      const sig = (init.headers as Record<string, string>)["x-noobshop-signature"];
      expect(sig).toBe(`sha256=${signWebhook("secret", ts, body)}`);
      return new Response("", { status: calls < 2 ? 500 : 200 });
    }) as unknown as typeof fetch;
    const result = await deliverWebhook({ id: "ep1", url: "https://example.com/hook", secret: "secret", topics: ["order.created"] }, "order.created", { id: 1 }, { fetcher });
    expect(result.status).toBe("delivered");
    expect(calls).toBe(2);
  });
});

describe("export", () => {
  it("never includes payment secrets", async () => {
    const { client, storeA } = await setup();
    const { encryptSecret } = await import("@/lib/crypto");
    const { getDb } = await import("@/lib/db/client");
    const db = await getDb();
    await db.update(schema.stores).set({ stripeSecretKeyEnc: encryptSecret("sk_test_123"), stripePublishableKey: "pk_test_123" }).where(sql`id = ${storeA.id}`);
    const { exportStoreData } = await import("@/lib/export");
    const data = await exportStoreData(storeA.id);
    const text = JSON.stringify(data);
    expect(text).not.toContain("sk_test_123");
    expect(text).not.toContain("stripeSecretKeyEnc");
    expect(data.format).toBe("noobshop-export/v1");
    await client.close();
  });
});
