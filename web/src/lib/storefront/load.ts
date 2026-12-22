import { cookies, headers } from "next/headers";
import { and, eq } from "drizzle-orm";
import * as schema from "@/lib/db/schema";
import { findStoreByHostname, findStoreBySlug } from "@/lib/tenant-lookup";
import { withStore } from "@/lib/tenant";
import type { StorefrontContext, StorefrontPage, StorefrontProduct, StorefrontTheme } from "./context";
import { localized } from "../utils";

export const CART_COOKIE_KEY = "noobshop_cart";
export const CURRENCY_COOKIE_KEY = "noobshop_currency";

const SUPPORTED_LOCALES = ["en", "zh"] as const;

function hostSlug(host: string): string | null {
  const hostname = host.split(":")[0].toLowerCase();
  const suffix = process.env.STORE_DOMAIN_SUFFIX ?? "localhost";
  if (hostname.endsWith(`.${suffix}`)) return hostname.slice(0, -(suffix.length + 1)).split(".")[0];
  return null;
}

// Absolute URL for canonical/OG metadata on the current storefront host.
export async function storefrontUrl(pathname: string): Promise<string> {
  const h = await headers();
  const host = h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (process.env.NODE_ENV === "production" ? "https" : "http");
  return `${proto}://${host}${pathname}`;
}

// Resolves the current storefront from the request host (custom domain or
// <slug>.<suffix>) or the ?store= query parameter used in local development.
export async function resolveStorefront(searchParams?: { store?: string; preview?: string }) {
  const h = await headers();
  const host = h.get("host") ?? "";
  const byHost = await findStoreByHostname(host.split(":")[0]);
  if (byHost) return byHost;
  const slug = hostSlug(host) ?? searchParams?.store;
  if (slug) {
    const store = await findStoreBySlug(slug);
    if (store) return store;
  }
  return (await findStoreBySlug("demo")) ?? null;
}

export async function loadStorefrontContext(opts: {
  store: NonNullable<Awaited<ReturnType<typeof resolveStorefront>>>;
  kind: string;
  handle?: string | null;
  productSlug?: string;
}): Promise<StorefrontContext> {
  const { store } = opts;
  const jar = await cookies();
  const localeCookie = jar.get("noobshop_locale")?.value;
  const locale = localeCookie && (SUPPORTED_LOCALES as readonly string[]).includes(localeCookie) ? localeCookie : store.locale;
  const currencyCookie = jar.get(CURRENCY_COOKIE_KEY)?.value ?? store.baseCurrency;
  const cartToken = jar.get(CART_COOKIE_KEY)?.value;

  // Explicit store_id filters are defense-in-depth on top of RLS: a DB role
  // that owns the tables (or is a superuser) bypasses RLS entirely, and the
  // storefront must never depend on the connection role for tenant isolation.
  return withStore(store.id, async (tx) => {
    const products = await tx
      .select()
      .from(schema.products)
      .where(and(eq(schema.products.status, "active"), eq(schema.products.storeId, store.id)));
    const variants = await tx.select().from(schema.productVariants).where(eq(schema.productVariants.storeId, store.id));
    const collections = await tx.select().from(schema.collections).where(eq(schema.collections.storeId, store.id));
    const pagesRows = await tx.select().from(schema.pages).where(eq(schema.pages.storeId, store.id));
    const themes = await tx.select().from(schema.themes).where(eq(schema.themes.storeId, store.id));
    const themeRow = themes.find((t) => t.status === "installed") ?? themes[0];
    const theme: StorefrontTheme = themeRow
      ? { id: themeRow.id, name: themeRow.name, colorScheme: themeRow.colorScheme as Record<string, string> }
      : { id: "default", name: "Default", colorScheme: {} };

    const toProduct = (p: (typeof products)[number]): StorefrontProduct => {
      const vs = variants.filter((v) => v.productId === p.id);
      const minPrice = vs.length ? Math.min(...vs.map((v) => v.priceCents)) : 0;
      const compareAt = vs.find((v) => v.priceCents === minPrice)?.compareAtCents ?? null;
      return {
        id: p.id,
        slug: p.slug,
        title: localized(p.title, locale),
        description: localized(p.description, locale),
        media: (p.media as { url: string; alt: string }[]) ?? [],
        priceCents: minPrice,
        compareAtCents: compareAt,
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
      pagesRows.find((p) => p.kind === opts.kind && (p.handle ?? null) === (opts.handle ?? null)) ??
      pagesRows.find((p) => p.kind === opts.kind);
    const page: StorefrontPage = pageRow
      ? {
          id: pageRow.id,
          kind: pageRow.kind,
          handle: pageRow.handle,
          title: pageRow.title as Record<string, string>,
          sections: (pageRow.sections as StorefrontPage["sections"]) ?? [],
        }
      : { id: "fallback", kind: opts.kind, handle: opts.handle ?? null, title: {}, sections: [] };

    const product = opts.productSlug ? storefrontProducts.find((p) => p.slug === opts.productSlug) : undefined;

    let cartCount = 0;
    if (cartToken) {
      const [cart] = await tx
        .select()
        .from(schema.carts)
        .where(and(eq(schema.carts.token, cartToken), eq(schema.carts.storeId, store.id)))
        .limit(1);
      cartCount = ((cart?.items as { quantity: number }[]) ?? []).reduce((n, i) => n + i.quantity, 0);
    }

    const [popup] = await tx
      .select()
      .from(schema.popups)
      .where(and(eq(schema.popups.active, true), eq(schema.popups.storeId, store.id)))
      .limit(1);

    const [rateRow] =
      currencyCookie !== store.baseCurrency
        ? await tx
            .select()
            .from(schema.currencyRates)
            .where(and(eq(schema.currencyRates.currency, currencyCookie), eq(schema.currencyRates.storeId, store.id)))
            .limit(1)
        : [];

    const contentPages = pagesRows.filter((p) => p.kind === "page" && p.handle && p.published);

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
      currency: currencyCookie,
      currencyRate: rateRow ? Number(rateRow.rate) : 1,
      cartCount,
      year: new Date().getFullYear(),
      theme,
      products: storefrontProducts,
      collections: collections.map((c) => ({
        slug: c.slug,
        title: localized(c.title, locale),
        productIds: c.productIds as string[],
      })),
      page,
      product,
      pages: contentPages.map((p) => ({ handle: p.handle as string, title: localized(p.title, locale) })),
      popup: popup
        ? {
            id: popup.id,
            title: localized(popup.title, locale),
            body: localized(popup.body, locale),
            ctaText: localized(popup.ctaText, locale),
            collectEmail: popup.collectEmail,
            delaySeconds: popup.delaySeconds,
          }
        : null,
    };
  });
}
