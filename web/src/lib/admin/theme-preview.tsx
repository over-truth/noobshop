import type { OfficialTheme } from "@/lib/theme/official";
import { SectionRenderer } from "@/lib/theme/render";
import type { StorefrontContext, StorefrontProduct } from "@/lib/storefront/context";
import { ThemeInstallForm } from "./official-themes";

// Renders each official theme's home preset with the real storefront section
// renderer (scaled down) so merchants can see the actual layout, colors and
// card style before switching — using sample products instead of store data.

const SAMPLE_PRODUCTS: StorefrontProduct[] = [
  {
    id: "sample-1",
    slug: "linen-tote",
    title: "Linen Tote",
    description: "A roomy everyday tote woven from European linen.",
    media: [{ url: "https://images.unsplash.com/photo-1594223274512-ad4803739b7c?w=800&q=80", alt: "Linen tote" }],
    priceCents: 3800,
    compareAtCents: null,
    variants: [],
    options: [],
  },
  {
    id: "sample-2",
    slug: "ceramic-mug",
    title: "Ceramic Mug",
    description: "Stoneware mug glazed by hand.",
    media: [{ url: "https://images.unsplash.com/photo-1514228742587-6b1558fca3d?w=800&q=80", alt: "Ceramic mug" }],
    priceCents: 2400,
    compareAtCents: null,
    variants: [],
    options: [],
  },
  {
    id: "sample-3",
    slug: "cotton-tee",
    title: "Cotton Tee",
    description: "Heavyweight organic cotton.",
    media: [{ url: "https://images.unsplash.com/photo-1441986300917-64674bd600d8?w=800&q=80", alt: "Cotton tee" }],
    priceCents: 3200,
    compareAtCents: null,
    variants: [],
    options: [],
  },
  {
    id: "sample-4",
    slug: "field-watch",
    title: "Field Watch",
    description: "A considered everyday watch.",
    media: [{ url: "https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=800&q=80", alt: "Field watch" }],
    priceCents: 12900,
    compareAtCents: null,
    variants: [],
    options: [],
  },
];

function previewContext(theme: OfficialTheme) {
  const sections = theme.home.map((s, i) => ({ id: `preview-${theme.key}-${i}`, type: s.type, settings: s.settings }));
  const ctx: StorefrontContext = {
    store: {
      id: "preview-store",
      name: "Demo Store",
      slug: "demo",
      description: "Handmade essentials shipped worldwide.",
      logoUrl: null,
      contactEmail: "demo@example.com",
      baseCurrency: "USD",
      locale: "en",
    },
    locale: "en",
    currency: "USD",
    currencyRate: 1,
    cartCount: 0,
    year: 2026,
    theme: { id: theme.key, name: theme.name, colorScheme: theme.colorScheme },
    products: SAMPLE_PRODUCTS,
    collections: [{ slug: "all", title: "All products", productIds: SAMPLE_PRODUCTS.map((p) => p.id) }],
    page: { id: "preview-home", kind: "home", handle: null, title: { en: "Home" }, sections },
    pages: [],
    popup: null,
  };
  return { sections, ctx };
}

export function ThemePreviewCard({ theme, installed }: { theme: OfficialTheme; installed: boolean }) {
  const { sections, ctx } = previewContext(theme);
  return (
    <div className="overflow-hidden rounded-xl border bg-white">
      <div className="pointer-events-none h-60 overflow-hidden" aria-hidden="true" style={{ background: theme.colorScheme.background }}>
        <div style={{ width: "200%", transform: "scale(0.5)", transformOrigin: "top left" }}>
          <SectionRenderer sections={sections} ctx={ctx} />
        </div>
      </div>
      <div className="space-y-2 p-4">
        <p className="text-sm font-medium">
          {theme.name}
          {installed && <span className="ml-2 rounded-full bg-green-100 px-2 py-0.5 text-xs text-green-800">使用中</span>}
        </p>
        <p className="text-xs font-medium text-neutral-600">{theme.style}</p>
        <p className="text-xs text-neutral-500">{theme.description}</p>
        <ThemeInstallForm themeKey={theme.key} installed={installed} />
        <p className="text-[11px] text-neutral-400">预览使用示例商品与文案，切换后将用你的店铺数据渲染首页。</p>
      </div>
    </div>
  );
}
