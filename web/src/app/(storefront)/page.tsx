import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SectionRenderer } from "@/lib/theme/render";
import { loadStorefrontContext, resolveStorefront, storefrontUrl } from "@/lib/storefront/load";
import { ProductCard } from "@/lib/theme/render";

export default async function HomePage({ searchParams }: PageProps<"/">) {
  const sp = await searchParams;
  const store = await resolveStorefront({ store: typeof sp.store === "string" ? sp.store : undefined });
  if (!store) notFound();
  const ctx = await loadStorefrontContext({ store, kind: "home" });
  const sections = ctx.page.sections.length > 0 ? ctx.page.sections : defaultHomeSections();
  return (
    <>
      <SectionRenderer sections={sections} ctx={ctx} />
      {ctx.page.sections.length === 0 && (
        <section className="mx-auto max-w-6xl px-4 pb-12">
          <div className="grid grid-cols-2 gap-6 md:grid-cols-4">
            {ctx.products.slice(0, 8).map((p) => (
              <ProductCard key={p.id} ctx={ctx} product={p} />
            ))}
          </div>
          {ctx.products.length === 0 && (
            <p className="py-12 text-center text-neutral-500">
              This store has no published products yet. Add some from the{" "}
              <Link className="underline" href="/admin">
                merchant dashboard
              </Link>
              .
            </p>
          )}
        </section>
      )}
    </>
  );
}

export function defaultHomeSections() {
  return [
    { id: "hero-1", type: "hero", settings: { heading: { en: "Welcome to our store", zh: "欢迎光临" }, subheading: { en: "Thoughtfully made essentials, shipped worldwide.", zh: "精心制作，全球发货。" }, ctaLabel: { en: "Shop now", zh: "立即选购" }, ctaLink: "/collections/all", height: "md", align: "center" } },
    { id: "grid-1", type: "product-grid", settings: { heading: { en: "Featured products", zh: "精选商品" }, limit: 8, columns: "3" } },
    { id: "newsletter-1", type: "newsletter", settings: { heading: { en: "Join the list", zh: "订阅邮件" }, body: { en: "Early access to new drops and offers.", zh: "抢先获取新品与优惠。" }, buttonLabel: { en: "Subscribe", zh: "订阅" } } },
  ];
}

export async function generateMetadata({ searchParams }: PageProps<"/">): Promise<Metadata> {
  const sp = await searchParams;
  const store = await resolveStorefront({ store: typeof sp.store === "string" ? sp.store : undefined });
  if (!store) return {};
  return {
    title: `${store.name} — ${store.description ?? "Online store"}`,
    description: store.description ?? undefined,
    alternates: { canonical: await storefrontUrl("/") },
    openGraph: { title: store.name, description: store.description ?? undefined },
  };
}
