import { describe, expect, it } from "vitest";
import { createTestDb } from "@/lib/db/client";
import { withStore } from "@/lib/tenant";
import * as schema from "@/lib/db/schema";
import { sql } from "drizzle-orm";

async function setup() {
  const { client, db } = await createTestDb();
  await db.execute(sql`create role app_user`);
  await db.execute(sql`grant usage on schema public to app_user`);
  await db.execute(sql`grant select, insert, update, delete on all tables in schema public to app_user`);
  await db.execute(sql`grant execute on all functions in schema public to app_user`);
  await db.execute(sql`set role app_user`);
  const [store] = await db.insert(schema.stores).values({ name: "Migrate Store", slug: "migrate" }).returning();
  return { client, store };
}

describe("store migration", () => {
  it("round-trips a store through export and import", async () => {
    const { client, store } = await setup();
    await withStore(store.id, async (tx) => {
      const [product] = await tx
        .insert(schema.products)
        .values({ storeId: store.id, slug: "keep-me", title: { en: "Keep me" }, status: "active" })
        .returning();
      await tx.insert(schema.productVariants).values({ storeId: store.id, productId: product.id, title: "Default", priceCents: 999 });
      await tx.insert(schema.discounts).values({ storeId: store.id, code: "MOVE10", kind: "percentage", value: 10 });
    });
    const { exportStoreData } = await import("@/lib/export");
    const bundle = await exportStoreData(store.id);
    expect(bundle.products.length).toBe(1);
    expect(bundle.discounts.length).toBe(1);

    // Import into a second store on the same deployment (simulates another host).
    const { getDb } = await import("@/lib/db/client");
    const db = await getDb();
    const [target] = await db.insert(schema.stores).values({ name: "Target Store", slug: "target" }).returning();
    const { importStoreData } = await import("@/lib/import");
    const result = await importStoreData(target.id, bundle as unknown as Record<string, unknown>, "merge");
    expect(result.imported.products).toBe(1);
    // The import preserves ids, so query the target store's product directly.
    const imported = await withStore(target.id, (tx) => tx.select().from(schema.products));
    expect(imported.map((p) => p.slug)).toEqual(["keep-me"]);
    // Re-importing the same bundle is idempotent (dedupe by business keys).
    const again = await importStoreData(target.id, bundle as unknown as Record<string, unknown>, "merge");
    expect(again.imported.products ?? 0).toBe(0);
    await client.close();
  });
});
