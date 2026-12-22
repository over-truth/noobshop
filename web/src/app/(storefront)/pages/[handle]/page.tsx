import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { SectionRenderer } from "@/lib/theme/render";
import { loadStorefrontContext, resolveStorefront, storefrontUrl } from "@/lib/storefront/load";

export async function generateMetadata({ params, searchParams }: PageProps<"/pages/[handle]">): Promise<Metadata> {
  const { handle } = await params;
  const sp = await searchParams;
  const store = await resolveStorefront({ store: typeof sp.store === "string" ? sp.store : undefined });
  if (!store) return {};
  const ctx = await loadStorefrontContext({ store, kind: "page", handle });
  if (ctx.page.id === "fallback") return {};
  const title = ctx.page.title[ctx.locale] ?? ctx.page.title.en ?? handle;
  return {
    title: `${title} — ${store.name}`,
    description: store.description ?? undefined,
    alternates: { canonical: await storefrontUrl(`/pages/${handle}`) },
    openGraph: { title, description: store.description ?? undefined },
  };
}

export default async function ContentPage({ params, searchParams }: PageProps<"/pages/[handle]">) {
  const { handle } = await params;
  const sp = await searchParams;
  const store = await resolveStorefront({ store: typeof sp.store === "string" ? sp.store : undefined });
  if (!store) notFound();
  const ctx = await loadStorefrontContext({ store, kind: "page", handle });
  if (ctx.page.id === "fallback") notFound();
  return (
    <article className="mx-auto max-w-3xl px-4 py-10">
      {ctx.page.sections.length > 0 ? (
        <SectionRenderer sections={ctx.page.sections} ctx={ctx} />
      ) : (
        <>
          <h1 className="text-3xl font-semibold tracking-tight">{ctx.page.title[ctx.locale] ?? ctx.page.title.en ?? handle}</h1>
          <p className="mt-6 text-neutral-600">
            This page is empty. Edit it from the{" "}
            <Link className="underline" href="/admin/theme">
              theme editor
            </Link>
            .
          </p>
        </>
      )}
    </article>
  );
}
