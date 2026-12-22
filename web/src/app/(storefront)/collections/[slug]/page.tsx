import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { ProductCard } from "@/lib/theme/render";
import { loadStorefrontContext, resolveStorefront, storefrontUrl } from "@/lib/storefront/load";

export async function generateMetadata({ params, searchParams }: PageProps<"/collections/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const sp = await searchParams;
  const store = await resolveStorefront({ store: typeof sp.store === "string" ? sp.store : undefined });
  if (!store) return {};
  const ctx = await loadStorefrontContext({ store, kind: "collection", handle: slug });
  const collection = ctx.collections.find((c) => c.slug === slug);
  const title = collection?.title ?? "All products";
  return {
    title: `${title} — ${store.name}`,
    description: store.description ?? undefined,
    alternates: { canonical: await storefrontUrl(`/collections/${slug}`) },
    openGraph: { title, description: store.description ?? undefined },
  };
}

export default async function CollectionPage({ params, searchParams }: PageProps<"/collections/[slug]">) {
  const { slug } = await params;
  const sp = await searchParams;
  const store = await resolveStorefront({ store: typeof sp.store === "string" ? sp.store : undefined });
  if (!store) notFound();
  const ctx = await loadStorefrontContext({ store, kind: "collection", handle: slug });
  const collection = ctx.collections.find((c) => c.slug === slug);
  const products =
    slug === "all" || !collection ? ctx.products : ctx.products.filter((p) => collection.productIds.includes(p.id));
  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <h1 className="text-3xl font-semibold tracking-tight">{collection?.title ?? "All products"}</h1>
      <div className="mt-8 grid grid-cols-2 gap-6 md:grid-cols-3 lg:grid-cols-4">
        {products.map((p) => (
          <ProductCard key={p.id} ctx={ctx} product={p} />
        ))}
      </div>
      {products.length === 0 && (
        <p className="py-12 text-center text-neutral-500">
          Nothing here yet. <Link href="/">Back to home</Link>
        </p>
      )}
    </div>
  );
}
