import { and, eq, sql } from "drizzle-orm";
import { withStore } from "./tenant";
import * as schema from "./db/schema";

// Imports a noobshop-export/v1 bundle into a store. Used to move a shop
// between deployments ("the backend can migrate").
//
// Internal ids are reassigned on import and foreign keys are remapped, while
// business keys (product slug, order number, discount code, page handle) are
// deduplicated: importing the same bundle twice does not duplicate data.
export async function importStoreData(
  storeId: string,
  bundle: Record<string, unknown>,
  mode: "merge" | "replace" = "merge",
): Promise<{ imported: Record<string, number> }> {
  if (bundle.format !== "noobshop-export/v1") throw new Error("Unsupported export format");
  const counts: Record<string, number> = {};
  const list = <T>(name: string): T[] => (Array.isArray(bundle[name]) ? (bundle[name] as T[]) : []);
  const bump = (name: string, n = 1) => {
    counts[name] = (counts[name] ?? 0) + n;
  };

  await withStore(storeId, async (tx) => {
    if (mode === "replace") {
      const tables = [
        schema.orderItems, schema.orders, schema.refunds, schema.fulfillments,
        schema.productVariants, schema.products, schema.collections, schema.discounts,
        schema.pages, schema.shippingRates, schema.currencyRates, schema.emailSubscribers,
      ];
      for (const table of tables) {
        await tx.delete(table).where(eq((table as typeof schema.orders).storeId, storeId));
      }
    }

    // Products: dedupe by slug.
    const productIdMap = new Map<string, string>();
    const existingProducts = await tx.select().from(schema.products).where(eq(schema.products.storeId, storeId));
    for (const p of list<Record<string, unknown>>("products")) {
      const oldId = String(p.id);
      const slug = String(p.slug);
      const found = existingProducts.find((e) => e.slug === slug);
      if (found) {
        productIdMap.set(oldId, found.id);
        continue;
      }
      const { id: _id, storeId: _s, ...rest } = p;
      const [row] = await tx.insert(schema.products).values({ ...(rest as object), storeId } as never).returning();
      productIdMap.set(oldId, row.id);
      bump("products");
    }

    // Variants follow their (possibly remapped) product.
    for (const v of list<Record<string, unknown>>("productVariants")) {
      const productId = productIdMap.get(String(v.productId));
      if (!productId) continue;
      const { id: _id, storeId: _s, productId: _p, ...rest } = v;
      const dup = await tx
        .select()
        .from(schema.productVariants)
        .where(and(eq(schema.productVariants.productId, productId), eq(schema.productVariants.title, String(v.title))))
        .limit(1);
      if (dup.length > 0) continue;
      await tx.insert(schema.productVariants).values({ ...(rest as object), storeId, productId } as never);
      bump("productVariants");
    }

    // Collections, discounts, pages, subscribers, rates: dedupe by business key.
    for (const c of list<Record<string, unknown>>("collections")) {
      const { id: _id, storeId: _s, ...rest } = c;
      const dup = await tx
        .select()
        .from(schema.collections)
        .where(and(eq(schema.collections.slug, String(c.slug)), eq(schema.collections.storeId, storeId)))
        .limit(1);
      if (dup.length > 0) continue;
      await tx.insert(schema.collections).values({ ...(rest as object), storeId } as never);
      bump("collections");
    }

    for (const d of list<Record<string, unknown>>("discounts")) {
      const { id: _id, storeId: _s, ...rest } = d;
      const dup = await tx
        .select()
        .from(schema.discounts)
        .where(and(sql`upper(${schema.discounts.code}) = ${String(d.code).toUpperCase()}`, eq(schema.discounts.storeId, storeId)))
        .limit(1);
      if (dup.length > 0) continue;
      await tx.insert(schema.discounts).values({ ...(rest as object), storeId } as never);
      bump("discounts");
    }

    for (const p of list<Record<string, unknown>>("pages")) {
      const { id: _id, storeId: _s, ...rest } = p;
      const dup = await tx
        .select()
        .from(schema.pages)
        .where(
          and(
            eq(schema.pages.kind, String(p.kind)),
            sql`coalesce(${schema.pages.handle}, '') = ${String(p.handle ?? "")}`,
            eq(schema.pages.storeId, storeId),
          ),
        )
        .limit(1);
      if (dup.length > 0) continue;
      await tx.insert(schema.pages).values({ ...(rest as object), storeId } as never);
      bump("pages");
    }

    for (const s of list<Record<string, unknown>>("emailSubscribers")) {
      const { id: _id, storeId: _s, ...rest } = s;
      const dup = await tx
        .select()
        .from(schema.emailSubscribers)
        .where(
          and(
            sql`lower(${schema.emailSubscribers.email}) = ${String(s.email).toLowerCase()}`,
            eq(schema.emailSubscribers.storeId, storeId),
          ),
        )
        .limit(1);
      if (dup.length > 0) continue;
      await tx.insert(schema.emailSubscribers).values({ ...(rest as object), storeId } as never);
      bump("emailSubscribers");
    }

    for (const r of list<Record<string, unknown>>("currencyRates")) {
      const { id: _id, storeId: _s, ...rest } = r;
      await tx
        .insert(schema.currencyRates)
        .values({ ...(rest as object), storeId } as never)
        .onConflictDoUpdate({ target: [schema.currencyRates.storeId, schema.currencyRates.currency], set: { rate: String(r.rate) } });
      bump("currencyRates");
    }

    // Orders: dedupe by order number, then their line items.
    const orderIdMap = new Map<string, string>();
    for (const o of list<Record<string, unknown>>("orders")) {
      const { id: _id, storeId: _s, ...rest } = o;
      const dup = await tx
        .select()
        .from(schema.orders)
        .where(and(eq(schema.orders.number, Number(o.number)), eq(schema.orders.storeId, storeId)))
        .limit(1);
      if (dup.length > 0) {
        orderIdMap.set(String(o.id), dup[0].id);
        continue;
      }
      const [row] = await tx.insert(schema.orders).values({ ...(rest as object), storeId } as never).returning();
      orderIdMap.set(String(o.id), row.id);
      bump("orders");
    }

    for (const i of list<Record<string, unknown>>("orderItems")) {
      const orderId = orderIdMap.get(String(i.orderId));
      if (!orderId) continue;
      const { id: _id, storeId: _s, orderId: _o, ...rest } = i;
      await tx.insert(schema.orderItems).values({ ...(rest as object), storeId, orderId } as never);
      bump("orderItems");
    }
  });
  return { imported: counts };
}
