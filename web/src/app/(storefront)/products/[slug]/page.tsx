import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SectionRenderer } from "@/lib/theme/render";
import { loadStorefrontContext, resolveStorefront, storefrontUrl } from "@/lib/storefront/load";
import { VariantPicker } from "@/lib/theme/interactive";

export default async function ProductPage({ params, searchParams }: PageProps<"/products/[slug]">) {
  const { slug } = await params;
  const sp = await searchParams;
  const store = await resolveStorefront({ store: typeof sp.store === "string" ? sp.store : undefined });
  if (!store) notFound();
  const ctx = await loadStorefrontContext({ store, kind: "product", productSlug: slug });
  const product = ctx.product;
  if (!product) notFound();
  const image = product.media[0];
  // Product structured data for rich results.
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.title,
    description: product.description,
    image: product.media.map((m) => m.url),
    offers: {
      "@type": "AggregateOffer",
      priceCurrency: ctx.store.baseCurrency,
      lowPrice: (product.priceCents / 100).toFixed(2),
      availability: product.variants.some((v) => v.inventoryQty > 0 || !v.trackInventory)
        ? "https://schema.org/InStock"
        : "https://schema.org/OutOfStock",
    },
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-10 md:grid-cols-2">
      <div className="space-y-3">
        <div className="aspect-square overflow-hidden rounded-lg bg-neutral-100">
          {image ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={image.url} alt={image.alt || product.title} className="h-full w-full object-cover" />
          ) : null}
        </div>
        {product.media.length > 1 && (
          <div className="grid grid-cols-4 gap-2">
            {product.media.slice(1, 5).map((m) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={m.url} src={m.url} alt={m.alt} className="aspect-square rounded-md object-cover" />
            ))}
          </div>
        )}
      </div>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">{product.title}</h1>
          <p className="mt-2 whitespace-pre-line text-neutral-600">{product.description}</p>
        </div>
        <VariantPicker variants={product.variants} currencyRate={ctx.currencyRate} currency={ctx.currency} storeSlug={store.slug} />
        <div className="border-t pt-6 text-sm text-neutral-500">
          <p>Secure checkout via Stripe · Ships worldwide</p>
        </div>
        {ctx.page.sections.length > 0 && <SectionRenderer sections={ctx.page.sections} ctx={ctx} />}
      </div>
      </div>
    </>
  );
}

export async function generateMetadata({ params, searchParams }: PageProps<"/products/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const sp = await searchParams;
  const store = await resolveStorefront({ store: typeof sp.store === "string" ? sp.store : undefined });
  if (!store) return {};
  const ctx = await loadStorefrontContext({ store, kind: "product", productSlug: slug });
  const product = ctx.product;
  if (!product) return {};
  return {
    title: `${product.title} — ${store.name}`,
    description: product.description.slice(0, 160),
    alternates: { canonical: await storefrontUrl(`/products/${slug}`) },
    openGraph: { title: product.title, description: product.description.slice(0, 160), images: product.media[0]?.url },
  };
}
