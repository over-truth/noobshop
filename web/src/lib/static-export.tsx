import { and, eq } from "drizzle-orm";
import * as schema from "@/lib/db/schema";
import { withStore } from "@/lib/tenant";
import type { StorefrontContext } from "@/lib/storefront/context";

// Renders a storefront page to standalone HTML for the static export.
// The exported site keeps links to the checkout (payments stay hosted).
export async function renderStaticPage(storeId: string, kind: string, handle: string | null, ctx: StorefrontContext): Promise<string> {
  const { renderToStaticMarkup } = await import("react-dom/server");
  const React = await import("react");
  const { SectionRendererStatic } = await import("@/lib/theme/static-render");
  const body = renderToStaticMarkup(React.createElement(SectionRendererStatic, { sections: ctx.page.sections, ctx }));
  const title = ctx.page.title[ctx.locale] ?? ctx.page.title.en ?? ctx.store.name;
  return `<!doctype html>
<html lang="${ctx.locale}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(title)} · ${escapeHtml(ctx.store.name)}</title>
<meta name="description" content="${escapeHtml(ctx.store.description ?? "")}">
<script src="https://cdn.tailwindcss.com"></script>
</head>
<body class="min-h-screen bg-white text-neutral-900">
<header class="border-b"><div class="mx-auto flex max-w-6xl items-center justify-between px-4 py-4">
  <a href="/index.html" class="text-lg font-semibold">${escapeHtml(ctx.store.name)}</a>
  <nav class="flex gap-4 text-sm"><a href="/collections/all.html">Shop</a><a href="/cart.html">Cart</a></nav>
</div></header>
<main>${body}</main>
<footer class="mt-16 border-t bg-neutral-50"><div class="mx-auto max-w-6xl px-4 py-8 text-xs text-neutral-500">
  © ${ctx.year} ${escapeHtml(ctx.store.name)} · Powered by noobshop
</div></footer>
</body>
</html>`;
}

export function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

// Collects every page that belongs in the static export.
export async function collectExportPages(storeId: string) {
  return withStore(storeId, async (tx) => {
    const pages = await tx.select().from(schema.pages).where(eq(schema.pages.storeId, storeId));
    const products = await tx
      .select()
      .from(schema.products)
      .where(and(eq(schema.products.status, "active"), eq(schema.products.storeId, storeId)));
    const collections = await tx.select().from(schema.collections).where(eq(schema.collections.storeId, storeId));
    return {
      pages: pages.map((p) => ({ kind: p.kind, handle: p.handle })),
      productSlugs: products.map((p) => p.slug),
      collectionSlugs: ["all", ...collections.map((c) => c.slug)],
    };
  });
}
