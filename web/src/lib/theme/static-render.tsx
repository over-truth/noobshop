// Static-render variants of the storefront sections: plain HTML with no
// client interactivity, used by the static site export.
import type { StorefrontContext } from "../storefront/context";
import { convertCents } from "../storefront/context";
import { formatMoney, localized } from "../utils";
import type { ThemeSection } from "./sections";

function text(settings: Record<string, unknown>, key: string, locale: string): string {
  const v = settings[key];
  if (v && typeof v === "object") return localized(v, locale);
  return v == null ? "" : String(v);
}

function money(ctx: StorefrontContext, cents: number) {
  return formatMoney(convertCents(cents, ctx.currencyRate), ctx.currency, ctx.locale === "zh" ? "zh-CN" : "en-US");
}

export function SectionRendererStatic({ sections, ctx }: { sections: ThemeSection[]; ctx: StorefrontContext }) {
  return (
    <>
      {sections.map((section) => {
        const s = section.settings;
        const locale = ctx.locale;
        switch (section.type) {
          case "announcement-bar":
            return (
              <div key={section.id} className="px-4 py-2 text-center text-xs" style={{ background: String(s.background ?? "#111"), color: String(s.foreground ?? "#fff") }}>
                {text(s, "text", locale)}
              </div>
            );
          case "hero":
            return (
              <section key={section.id} className="flex min-h-[380px] flex-col items-center justify-center bg-neutral-900 px-6 text-center text-white">
                <h1 className="text-4xl font-semibold">{text(s, "heading", locale)}</h1>
                <p className="mt-3 max-w-xl text-white/80">{text(s, "subheading", locale)}</p>
                {text(s, "ctaLabel", locale) && (
                  <a href={String(s.ctaLink ?? "/collections/all.html")} className="mt-6 rounded-full bg-white px-8 py-3 text-sm text-neutral-900">
                    {text(s, "ctaLabel", locale)}
                  </a>
                )}
              </section>
            );
          case "product-grid":
            return (
              <section key={section.id} className="mx-auto max-w-6xl px-4 py-12">
                <h2 className="mb-6 text-2xl font-semibold">{text(s, "heading", locale)}</h2>
                <div className="grid grid-cols-2 gap-6 md:grid-cols-3">
                  {ctx.products.slice(0, Number(s.limit ?? 8)).map((p) => (
                    <a key={p.id} href={`/products/${p.slug}.html`} className="block">
                      <div className="aspect-[4/5] overflow-hidden rounded-lg bg-neutral-100">
                        {p.media[0] && <img src={p.media[0].url} alt={p.media[0].alt} className="h-full w-full object-cover" />}
                      </div>
                      <div className="mt-2 flex justify-between text-sm">
                        <span>{p.title}</span>
                        <span>{money(ctx, p.priceCents)}</span>
                      </div>
                    </a>
                  ))}
                </div>
              </section>
            );
          case "image-with-text":
            return (
              <section key={section.id} className="mx-auto grid max-w-6xl items-center gap-8 px-4 py-12 md:grid-cols-2">
                <div className="aspect-[4/3] rounded-lg bg-neutral-100">
                  {String(s.image ?? "") && <img src={String(s.image)} alt="" className="h-full w-full rounded-lg object-cover" />}
                </div>
                <div>
                  <h2 className="text-2xl font-semibold">{text(s, "heading", locale)}</h2>
                  <p className="mt-3 whitespace-pre-line text-neutral-600">{text(s, "body", locale)}</p>
                </div>
              </section>
            );
          case "testimonial-carousel":
            return (
              <section key={section.id} className="mx-auto max-w-3xl px-4 py-12 text-center">
                <h2 className="mb-6 text-2xl font-semibold">{text(s, "heading", locale)}</h2>
                <blockquote className="rounded-xl bg-neutral-100 p-8 italic">“{text(s, "quote1", locale)}”<footer className="mt-3 text-sm not-italic text-neutral-500">— {String(s.author1 ?? "")}</footer></blockquote>
              </section>
            );
          case "newsletter":
            return (
              <section key={section.id} className="mx-auto max-w-3xl px-4 py-12 text-center">
                <h2 className="text-2xl font-semibold">{text(s, "heading", locale)}</h2>
                <p className="mt-2 text-neutral-600">{text(s, "body", locale)}</p>
                <p className="mt-4 text-xs text-neutral-400">Subscribe on the live site.</p>
              </section>
            );
          case "rich-text":
            return (
              <section key={section.id} className={`mx-auto max-w-3xl px-4 py-12 ${s.align === "center" ? "text-center" : ""}`}>
                {text(s, "heading", locale) && <h2 className="text-2xl font-semibold">{text(s, "heading", locale)}</h2>}
                <div className="mt-3 whitespace-pre-line text-neutral-600">{text(s, "content", locale)}</div>
              </section>
            );
          default:
            return null;
        }
      })}
    </>
  );
}
