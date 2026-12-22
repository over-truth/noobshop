import { and, eq } from "drizzle-orm";
import * as schema from "@/lib/db/schema";
import { withStore } from "@/lib/tenant";
import type { StorefrontContext, StorefrontProduct } from "@/lib/storefront/context";
import { localized } from "@/lib/utils";

// Builds a storefront context outside a request (no cookies), for static export.
export async function resolveStorefrontContextForExport(storeId: string, kind: string, handle: string | null): Promise<StorefrontContext> {
  return withStore(storeId, async (tx) => {
    const [store] = await tx.select().from(schema.stores).where(eq(schema.stores.id, storeId)).limit(1);
    const locale = store.locale;
    const products = await tx
      .select()
      .from(schema.products)
      .where(and(eq(schema.products.status, "active"), eq(schema.products.storeId, storeId)));
    const variants = await tx.select().from(schema.productVariants).where(eq(schema.productVariants.storeId, storeId));
    const collections = await tx.select().from(schema.collections).where(eq(schema.collections.storeId, storeId));
    const pagesRows = await tx.select().from(schema.pages).where(eq(schema.pages.storeId, storeId));
    const themes = await tx.select().from(schema.themes).where(eq(schema.themes.storeId, storeId));
    const themeRow = themes.find((t) => t.status === "installed") ?? themes[0];

    const toProduct = (p: (typeof products)[number]): StorefrontProduct => {
      const vs = variants.filter((v) => v.productId === p.id);
      const minPrice = vs.length ? Math.min(...vs.map((v) => v.priceCents)) : 0;
      return {
        id: p.id,
        slug: p.slug,
        title: localized(p.title, locale),
        description: localized(p.description, locale),
        media: (p.media as { url: string; alt: string }[]) ?? [],
        priceCents: minPrice,
        compareAtCents: null,
        options: (p.options as { name: string; values: string[] }[]) ?? [],
        variants: vs.map((v) => ({
          id: v.id,
          title: v.title,
          optionValues: v.optionValues as { name: string; value: string }[],
          priceCents: v.priceCents,
          compareAtCents: v.compareAtCents,
          inventoryQty: v.inventoryQty,
          trackInventory: v.trackInventory,
          weightGrams: v.weightGrams,
          sku: v.sku,
        })),
      };
    };

    const storefrontProducts = products.map(toProduct);
    const pageRow =
      pagesRows.find((p) => p.kind === kind && (p.handle ?? null) === (handle ?? null)) ?? pagesRows.find((p) => p.kind === kind);

    return {
      store: {
        id: store.id,
        name: store.name,
        slug: store.slug,
        description: store.description,
        logoUrl: store.logoUrl,
        contactEmail: store.contactEmail,
        baseCurrency: store.baseCurrency,
        locale: store.locale,
      },
      locale,
      currency: store.baseCurrency,
      currencyRate: 1,
      cartCount: 0,
      year: new Date().getFullYear(),
      theme: themeRow ? { id: themeRow.id, name: themeRow.name, colorScheme: themeRow.colorScheme as Record<string, string> } : { id: "default", name: "Default", colorScheme: {} },
      products: storefrontProducts,
      collections: collections.map((c) => ({ slug: c.slug, title: localized(c.title, locale), productIds: c.productIds as string[] })),
      page: pageRow
        ? { id: pageRow.id, kind: pageRow.kind, handle: pageRow.handle, title: pageRow.title as Record<string, string>, sections: (pageRow.sections as StorefrontContext["page"]["sections"]) ?? [] }
        : { id: "fallback", kind, handle, title: {}, sections: [] },
      product: kind === "product" && handle ? storefrontProducts.find((p) => p.slug === handle) : undefined,
      pages: pagesRows.filter((p) => p.kind === "page" && p.handle).map((p) => ({ handle: p.handle as string, title: localized(p.title, locale) })),
      popup: null,
    };
  });
}
