import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { resolveStorefrontContextForExport } from "@/lib/export-pages";
import { collectExportPages, renderStaticPage } from "@/lib/static-export";

// Exports the storefront as a static site (the "storefront can leave" promise):
// every page is plain HTML that can be hosted anywhere; checkout links back to
// the hosted platform.
export async function runStaticExport(storeId: string, outDir: string): Promise<{ files: string[] }> {
  const manifest = await collectExportPages(storeId);
  const files: string[] = [];
  const write = (rel: string, content: string) => {
    const full = path.join(outDir, rel);
    mkdirSync(path.dirname(full), { recursive: true });
    writeFileSync(full, content);
    files.push(rel);
  };

  for (const page of manifest.pages) {
    const ctx = await resolveStorefrontContextForExport(storeId, page.kind, page.handle);
    const html = await renderStaticPage(storeId, page.kind, page.handle, ctx);
    const rel = page.kind === "home" ? "index.html" : page.handle ? `${page.kind === "page" ? "pages" : page.kind}/${page.handle}.html` : `${page.kind}.html`;
    write(rel, html);
  }
  for (const slug of manifest.productSlugs) {
    const ctx = await resolveStorefrontContextForExport(storeId, "product", slug);
    write(`products/${slug}.html`, await renderStaticPage(storeId, "product", slug, ctx));
  }
  for (const slug of manifest.collectionSlugs) {
    const ctx = await resolveStorefrontContextForExport(storeId, "collection", slug);
    write(`collections/${slug}.html`, await renderStaticPage(storeId, "collection", slug, ctx));
  }
  write("robots.txt", "User-agent: *\nAllow: /\n");
  return { files };
}
