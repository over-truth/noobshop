import type { MetadataRoute } from "next";
import { and, eq } from "drizzle-orm";
import * as schema from "@/lib/db/schema";
import { findStoreBySlug } from "@/lib/tenant-lookup";
import { withStore } from "@/lib/tenant";
import { headers } from "next/headers";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const h = await headers();
  const host = h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (process.env.NODE_ENV === "production" ? "https" : "http");
  const base = `${proto}://${host}`;
  const store = await findStoreBySlug(process.env.DEFAULT_STORE_SLUG ?? "demo");
  if (!store) return [];
  return withStore(store.id, async (tx) => {
    const products = await tx
      .select()
      .from(schema.products)
      .where(and(eq(schema.products.status, "active"), eq(schema.products.storeId, store.id)));
    const pages = await tx
      .select()
      .from(schema.pages)
      .where(and(eq(schema.pages.kind, "page"), eq(schema.pages.storeId, store.id)));
    return [
      { url: `${base}/`, changeFrequency: "daily" as const, priority: 1 },
      { url: `${base}/collections/all`, changeFrequency: "daily" as const, priority: 0.8 },
      ...products.map((p) => ({ url: `${base}/products/${p.slug}`, changeFrequency: "weekly" as const, priority: 0.7 })),
      ...pages.filter((p) => p.handle && p.published).map((p) => ({ url: `${base}/pages/${p.handle}`, changeFrequency: "monthly" as const, priority: 0.4 })),
    ];
  });
}
