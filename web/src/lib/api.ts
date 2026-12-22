import { and, eq } from "drizzle-orm";
import * as schema from "./db/schema";
import { withStore } from "./tenant";

// Implementation of the public REST API v1 (see app/api/v1/[[...path]]/route.ts).
export const api = {
  async getShop(storeId: string) {
    return withStore(storeId, async (tx) => {
      const [store] = await tx.select().from(schema.stores).where(eq(schema.stores.id, storeId)).limit(1);
      return {
        id: store.id,
        name: store.name,
        slug: store.slug,
        description: store.description,
        baseCurrency: store.baseCurrency,
        locale: store.locale,
        country: store.country,
        plan: store.plan,
        orderCount: store.orderCount,
        createdAt: store.createdAt,
      };
    });
  },

  async listProducts(storeId: string, params: URLSearchParams) {
    const limit = Math.min(100, Math.max(1, Number(params.get("limit") ?? 20)));
    const status = params.get("status");
    return withStore(storeId, async (tx) => {
      const rows = await tx.select().from(schema.products).where(eq(schema.products.storeId, storeId)).limit(limit);
      const filtered = rows.filter((p) => !status || p.status === status);
      const variants = await tx.select().from(schema.productVariants).where(eq(schema.productVariants.storeId, storeId));
      return {
        data: filtered.map((p) => ({ ...p, variants: variants.filter((v) => v.productId === p.id) })),
      };
    });
  },

  async createProduct(
    storeId: string,
    input: { slug: string; title: Record<string, string>; status?: string; variants?: { title: string; priceCents: number; inventoryQty?: number }[] },
  ) {
    return withStore(storeId, async (tx) => {
      const [product] = await tx
        .insert(schema.products)
        .values({ storeId, slug: input.slug, title: input.title, status: input.status ?? "draft" })
        .returning();
      const variants = input.variants?.length
        ? await tx
            .insert(schema.productVariants)
            .values(
              input.variants.map((v, i) => ({
                storeId,
                productId: product.id,
                title: v.title,
                priceCents: v.priceCents,
                inventoryQty: v.inventoryQty ?? 0,
                position: i,
              })),
            )
            .returning()
        : [];
      return { ...product, variants };
    });
  },

  async getProduct(storeId: string, id: string) {
    return withStore(storeId, async (tx) => {
      const [product] = await tx
        .select()
        .from(schema.products)
        .where(and(eq(schema.products.id, id), eq(schema.products.storeId, storeId)))
        .limit(1);
      if (!product) throw new Error("Product not found");
      const variants = await tx
        .select()
        .from(schema.productVariants)
        .where(and(eq(schema.productVariants.productId, id), eq(schema.productVariants.storeId, storeId)));
      return { ...product, variants };
    });
  },

  async updateProduct(storeId: string, id: string, input: Record<string, unknown>) {
    const allowed = ["slug", "status", "title", "description", "seoTitle", "seoDescription", "options", "media"];
    const patch = Object.fromEntries(Object.entries(input).filter(([k]) => allowed.includes(k)));
    return withStore(storeId, async (tx) => {
      const [product] = await tx
        .update(schema.products)
        .set({ ...patch, updatedAt: new Date() })
        .where(and(eq(schema.products.id, id), eq(schema.products.storeId, storeId)))
        .returning();
      if (!product) throw new Error("Product not found");
      return product;
    });
  },

  async deleteProduct(storeId: string, id: string) {
    return withStore(storeId, async (tx) => {
      await tx.delete(schema.products).where(and(eq(schema.products.id, id), eq(schema.products.storeId, storeId)));
      return { deleted: true };
    });
  },

  async listVariants(storeId: string, productId: string) {
    return withStore(storeId, (tx) =>
      tx
        .select()
        .from(schema.productVariants)
        .where(and(eq(schema.productVariants.productId, productId), eq(schema.productVariants.storeId, storeId))),
    );
  },

  async listOrders(storeId: string, params: URLSearchParams) {
    const limit = Math.min(100, Math.max(1, Number(params.get("limit") ?? 20)));
    const status = params.get("financial_status");
    return withStore(storeId, async (tx) => {
      const rows = (await tx.select().from(schema.orders).where(eq(schema.orders.storeId, storeId)).limit(limit)).filter(
        (o) => !status || o.financialStatus === status,
      );
      const items = await tx.select().from(schema.orderItems).where(eq(schema.orderItems.storeId, storeId));
      return { data: rows.map((o) => ({ ...o, items: items.filter((i) => i.orderId === o.id) })) };
    });
  },

  async getOrder(storeId: string, id: string) {
    return withStore(storeId, async (tx) => {
      const [order] = await tx
        .select()
        .from(schema.orders)
        .where(and(eq(schema.orders.id, id), eq(schema.orders.storeId, storeId)))
        .limit(1);
      if (!order) throw new Error("Order not found");
      const items = await tx
        .select()
        .from(schema.orderItems)
        .where(and(eq(schema.orderItems.orderId, id), eq(schema.orderItems.storeId, storeId)));
      return { ...order, items };
    });
  },

  async updateOrder(storeId: string, id: string, input: { note?: string; tags?: string[] }) {
    return withStore(storeId, async (tx) => {
      const [order] = await tx
        .update(schema.orders)
        .set({ note: input.note, tags: input.tags ?? undefined, updatedAt: new Date() })
        .where(and(eq(schema.orders.id, id), eq(schema.orders.storeId, storeId)))
        .returning();
      if (!order) throw new Error("Order not found");
      return order;
    });
  },

  async listCustomers(storeId: string) {
    return withStore(storeId, async (tx) => {
      const orders = await tx.select().from(schema.orders).where(eq(schema.orders.storeId, storeId));
      const map = new Map<string, { email: string; orders: number; spent: number }>();
      for (const o of orders) {
        if (!o.email || o.financialStatus !== "paid") continue;
        const cur = map.get(o.email) ?? { email: o.email, orders: 0, spent: 0 };
        cur.orders++;
        cur.spent += o.totalCents;
        map.set(o.email, cur);
      }
      return { data: [...map.values()] };
    });
  },

  async listWebhooks(storeId: string) {
    return withStore(storeId, async (tx) => {
      const rows = await tx.select().from(schema.webhookEndpoints).where(eq(schema.webhookEndpoints.storeId, storeId));
      return rows.map((w) => ({ id: w.id, url: w.url, topics: w.topics, active: w.active }));
    });
  },

  async listDiscounts(storeId: string) {
    return withStore(storeId, (tx) => tx.select().from(schema.discounts).where(eq(schema.discounts.storeId, storeId)));
  },
};
