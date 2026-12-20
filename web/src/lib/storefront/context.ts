import type { StoreRow } from "../tenant";
import type { ThemeSection } from "../theme/sections";

// ---------------------------------------------------------------------------
// Storefront view models (server-loaded, passed to section renderers)
// ---------------------------------------------------------------------------

export type StorefrontProduct = {
  id: string;
  slug: string;
  title: string;
  description: string;
  media: { url: string; alt: string }[];
  priceCents: number;
  compareAtCents: number | null;
  variants: {
    id: string;
    title: string;
    optionValues: { name: string; value: string }[];
    priceCents: number;
    compareAtCents: number | null;
    inventoryQty: number;
    trackInventory: boolean;
    weightGrams: number;
    sku: string | null;
  }[];
  options: { name: string; values: string[] }[];
};

export type StorefrontPage = {
  id: string;
  kind: string;
  handle: string | null;
  title: Record<string, string>;
  sections: ThemeSection[];
};

export type StorefrontTheme = {
  id: string;
  name: string;
  colorScheme: Record<string, string>;
};

export type StorefrontContext = {
  store: Pick<StoreRow, "id" | "name" | "slug" | "description" | "logoUrl" | "contactEmail" | "baseCurrency" | "locale">;
  locale: string;
  currency: string;
  currencyRate: number;
  cartCount: number;
  year: number;
  theme: StorefrontTheme;
  products: StorefrontProduct[];
  collections: { slug: string; title: string; productIds: string[] }[];
  page: StorefrontPage;
  product?: StorefrontProduct;
  pages: { handle: string; title: string }[];
  popup?: { id: string; title: string; body: string; ctaText: string; collectEmail: boolean; delaySeconds: number } | null;
};

export function convertCents(cents: number, rate: number): number {
  return Math.round(cents * rate);
}
