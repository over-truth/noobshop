import Link from "next/link";
import type { StorefrontContext, StorefrontProduct } from "../storefront/context";
import { convertCents } from "../storefront/context";
import { formatMoney, localized } from "../utils";
import type { ThemeSection } from "./sections";
import { AddToCartForm, NewsletterForm, TestimonialCarousel } from "./interactive";
import { PreferenceForm } from "./preferences";

type SectionProps = { section: ThemeSection; ctx: StorefrontContext };

function settings(section: ThemeSection) {
  return section.settings as Record<string, string | number | boolean | undefined>;
}

function text(s: Record<string, unknown>, key: string, locale: string): string {
  const v = s[key];
  if (v && typeof v === "object") return localized(v, locale);
  return v == null ? "" : String(v);
}

function money(ctx: StorefrontContext, cents: number) {
  return formatMoney(convertCents(cents, ctx.currencyRate), ctx.currency, ctx.locale === "zh" ? "zh-CN" : "en-US");
}

export type CardStyle = "rounded" | "sharp" | "soft";

function themeColors(ctx: StorefrontContext) {
  const c = ctx.theme.colorScheme ?? {};
  return { background: c.background, foreground: c.foreground, accent: c.accent, muted: c.muted };
}

function ProductCard({ ctx, product, cardStyle = "rounded" }: { ctx: StorefrontContext; product: StorefrontProduct; cardStyle?: CardStyle }) {
  const image = product.media[0];
  const frame =
    cardStyle === "sharp"
      ? "aspect-[4/5] overflow-hidden border border-neutral-900 bg-white"
      : cardStyle === "soft"
        ? "aspect-[4/5] overflow-hidden rounded-[28px] bg-neutral-100"
        : "aspect-[4/5] overflow-hidden rounded-lg bg-neutral-100";
  return (
    <Link href={`/products/${product.slug}`} className="group block">
      <div className={frame}>
        {image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={image.url} alt={image.alt || product.title} className="h-full w-full object-cover transition group-hover:scale-105" />
        ) : (
          <div className="flex h-full items-center justify-center text-sm text-neutral-400">No image</div>
        )}
      </div>
      <div className="mt-3 flex items-baseline justify-between gap-2">
        <span className={cardStyle === "sharp" ? "text-sm font-medium uppercase tracking-wide" : "text-sm font-medium"}>{product.title}</span>
        <span className="text-sm">
          {product.compareAtCents ? <s className="mr-1 text-neutral-400">{money(ctx, product.compareAtCents)}</s> : null}
          {money(ctx, product.priceCents)}
        </span>
      </div>
    </Link>
  );
}

export function StorefrontHeader({ ctx }: { ctx: StorefrontContext }) {
  return (
    <header className="sticky top-0 z-20 border-b bg-white/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-6 px-4 py-4">
        <Link href="/" className="text-lg font-semibold tracking-tight">
          {ctx.store.name}
        </Link>
        <nav className="hidden gap-6 text-sm md:flex">
          <Link href="/collections/all">Shop</Link>
          {ctx.pages.slice(0, 3).map((p) => (
            <Link key={p.handle} href={`/pages/${p.handle}`}>
              {p.title}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-4 text-sm">
          <PreferenceForm
            kind="currency"
            current={ctx.currency}
            back={"/"}
            options={[
              { value: ctx.store.baseCurrency, label: ctx.store.baseCurrency },
              { value: "EUR", label: "EUR" },
              { value: "GBP", label: "GBP" },
              { value: "CNY", label: "CNY" },
              { value: "JPY", label: "JPY" },
            ]}
          />
          <PreferenceForm
            kind="locale"
            current={ctx.locale}
            back={"/"}
            options={[
              { value: "en", label: "EN" },
              { value: "zh", label: "中文" },
            ]}
          />
          <Link href="/cart" className="relative">
            Cart
            {ctx.cartCount > 0 && (
              <span className="absolute -right-3 -top-2 rounded-full bg-neutral-900 px-1.5 text-[10px] text-white">{ctx.cartCount}</span>
            )}
          </Link>
        </div>
      </div>
    </header>
  );
}

export function StorefrontFooter({ ctx }: { ctx: StorefrontContext }) {
  return (
    <footer className="mt-16 border-t bg-neutral-50">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 md:grid-cols-3">
        <div>
          <p className="font-semibold">{ctx.store.name}</p>
          <p className="mt-2 text-sm text-neutral-500">{ctx.store.description}</p>
        </div>
        <div className="text-sm">
          <p className="font-medium">Shop</p>
          <ul className="mt-2 space-y-1 text-neutral-500">
            <li><Link href="/collections/all">All products</Link></li>
            {ctx.pages.map((p) => (
              <li key={p.handle}><Link href={`/pages/${p.handle}`}>{p.title}</Link></li>
            ))}
            <li><Link href="/pages/privacy">Privacy policy</Link></li>
          </ul>
        </div>
        <div className="text-sm">
          <p className="font-medium">Payments</p>
          <p className="mt-2 text-neutral-500">Cards via Stripe</p>
          <p className="mt-4 text-xs text-neutral-400">© {ctx.year} {ctx.store.name}. Powered by noobshop.</p>
        </div>
      </div>
    </footer>
  );
}

function renderSection({ section, ctx }: SectionProps) {
  const s = settings(section);
  const locale = ctx.locale;
  const colors = themeColors(ctx);
  switch (section.type) {
    case "announcement-bar":
      return (
        <div style={{ background: String(s.background), color: String(s.foreground) }} className="px-4 py-2 text-center text-xs">
          {text(s, "text", locale)}
        </div>
      );
    case "hero": {
      const heights: Record<string, string> = { sm: "min-h-[300px]", md: "min-h-[460px]", lg: "min-h-[620px]" };
      const img = String(s.image ?? "");
      const layout = String(s.layout ?? "center");
      const ctaLabel = text(s, "ctaLabel", locale);
      const ctaHref = String(s.ctaLink ?? "/collections/all");
      if (layout === "split") {
        return (
          <section className="grid md:grid-cols-2">
            <div
              className="flex items-center px-6 py-16 md:px-12 md:py-24"
              style={{ background: colors.muted ?? colors.background, color: colors.foreground }}
            >
              <div className="max-w-md">
                <h1 className="text-4xl font-semibold tracking-tight md:text-5xl">{text(s, "heading", locale)}</h1>
                <p className="mt-4 text-lg opacity-75">{text(s, "subheading", locale)}</p>
                {ctaLabel && (
                  <Link
                    href={ctaHref}
                    className="mt-8 inline-block rounded-full px-8 py-3 text-sm font-medium text-white"
                    style={{ background: colors.accent ?? "#171717" }}
                  >
                    {ctaLabel}
                  </Link>
                )}
              </div>
            </div>
            <div
              className="relative min-h-[300px]"
              style={
                img
                  ? { backgroundImage: `url(${img})`, backgroundSize: "cover", backgroundPosition: "center" }
                  : { background: colors.accent ?? "#171717" }
              }
            >
              {!img && <div className="absolute inset-0 flex items-center justify-center text-sm text-white/70">No image</div>}
            </div>
          </section>
        );
      }
      if (layout === "editorial") {
        return (
          <section style={{ background: colors.background, color: colors.foreground }} className="mx-auto max-w-6xl px-4 py-24">
            <h1 className="max-w-3xl text-6xl font-bold uppercase leading-[0.95] tracking-tight md:text-7xl">{text(s, "heading", locale)}</h1>
            <p className="mt-6 max-w-xl text-lg opacity-70">{text(s, "subheading", locale)}</p>
            {ctaLabel && (
              <Link href={ctaHref} className="mt-10 inline-block border-b-2 pb-1 text-sm font-semibold" style={{ borderColor: colors.accent ?? colors.foreground }}>
                {ctaLabel}
              </Link>
            )}
          </section>
        );
      }
      return (
        <section
          className={`relative flex ${heights[String(s.height ?? "md")]} items-center justify-center overflow-hidden bg-neutral-900`}
          style={img ? { backgroundImage: `url(${img})`, backgroundSize: "cover", backgroundPosition: "center" } : undefined}
        >
          <div className="absolute inset-0 bg-black/35" />
          <div className={`relative z-10 max-w-2xl px-6 text-white ${s.align === "left" ? "mr-auto text-left" : "text-center"}`}>
            <h1 className="text-4xl font-semibold tracking-tight md:text-5xl">{text(s, "heading", locale)}</h1>
            <p className="mt-4 text-lg text-white/85">{text(s, "subheading", locale)}</p>
            {ctaLabel && (
              <Link
                href={ctaHref}
                className="mt-8 inline-block rounded-full bg-white px-8 py-3 text-sm font-medium text-neutral-900 hover:bg-neutral-100"
                style={colors.accent ? { background: colors.accent, color: "#ffffff" } : undefined}
              >
                {ctaLabel}
              </Link>
            )}
          </div>
        </section>
      );
    }
    case "product-grid": {
      const limit = Number(s.limit ?? 8);
      const collectionSlug = String(s.collection ?? "");
      const collection = ctx.collections.find((c) => c.slug === collectionSlug);
      const items = (collection ? ctx.products.filter((p) => collection.productIds.includes(p.id)) : ctx.products).slice(0, limit);
      const cols: Record<string, string> = { "2": "sm:grid-cols-2", "3": "sm:grid-cols-2 md:grid-cols-3", "4": "sm:grid-cols-2 md:grid-cols-4" };
      const cardStyle: CardStyle = (["rounded", "sharp", "soft"].includes(String(s.cardStyle)) ? String(s.cardStyle) : "rounded") as CardStyle;
      return (
        <section className="mx-auto max-w-6xl px-4 py-12">
          {text(s, "heading", locale) && (
            <h2 className={`mb-8 text-2xl font-semibold tracking-tight ${cardStyle === "sharp" ? "uppercase" : ""}`}>{text(s, "heading", locale)}</h2>
          )}
          <div className={`grid grid-cols-2 gap-6 ${cols[String(s.columns ?? "3")]}`}>
            {items.map((p) => (
              <ProductCard key={p.id} ctx={ctx} product={p} cardStyle={cardStyle} />
            ))}
          </div>
        </section>
      );
    }
    case "featured-product": {
      const product = ctx.products.find((p) => p.slug === String(s.productSlug ?? ""));
      if (!product) return null;
      const image = product.media[0];
      return (
        <section className="mx-auto grid max-w-6xl gap-8 px-4 py-12 md:grid-cols-2">
          <div className="aspect-square overflow-hidden rounded-lg bg-neutral-100">
            {image && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={image.url} alt={image.alt} className="h-full w-full object-cover" />
            )}
          </div>
          <div className="flex flex-col justify-center">
            <h2 className="text-2xl font-semibold">{text(s, "heading", locale) || product.title}</h2>
            <p className="mt-3 text-neutral-600">{product.description}</p>
            <p className="mt-4 text-lg">{money(ctx, product.priceCents)}</p>
            <Link
              href={`/products/${product.slug}`}
              className="mt-6 inline-block w-fit rounded-full bg-neutral-900 px-6 py-3 text-sm text-white"
              style={colors.accent ? { background: colors.accent } : undefined}
            >
              View product
            </Link>
          </div>
        </section>
      );
    }
    case "rich-text":
      return (
        <section className={`mx-auto max-w-3xl px-4 py-12 ${s.align === "center" ? "text-center" : ""}`}>
          {text(s, "heading", locale) && <h2 className="text-2xl font-semibold">{text(s, "heading", locale)}</h2>}
          <div className="mt-4 whitespace-pre-line text-neutral-600">{text(s, "content", locale)}</div>
        </section>
      );
    case "image-with-text": {
      const img = (
        <div className="aspect-[4/3] overflow-hidden rounded-lg bg-neutral-100">
          {String(s.image ?? "") ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={String(s.image)} alt="" className="h-full w-full object-cover" />
          ) : null}
        </div>
      );
      const txt = (
        <div className="flex flex-col justify-center">
          <h2 className="text-2xl font-semibold">{text(s, "heading", locale)}</h2>
          <p className="mt-3 whitespace-pre-line text-neutral-600">{text(s, "body", locale)}</p>
          {text(s, "ctaLabel", locale) && (
            <Link
              href={String(s.ctaLink ?? "/collections/all")}
              className="mt-6 w-fit rounded-full border px-6 py-3 text-sm"
              style={colors.accent ? { borderColor: colors.accent, color: colors.accent } : undefined}
            >
              {text(s, "ctaLabel", locale)}
            </Link>
          )}
        </div>
      );
      return (
        <section className="mx-auto grid max-w-6xl items-center gap-8 px-4 py-12 md:grid-cols-2">
          {s.imagePosition === "right" ? <>{txt}{img}</> : <>{img}{txt}</>}
        </section>
      );
    }
    case "testimonial-carousel": {
      const items = [1, 2, 3]
        .map((i) => ({ quote: text(s, `quote${i}`, locale), author: String(s[`author${i}`] ?? "") }))
        .filter((t) => t.quote);
      return (
        <section className="mx-auto max-w-6xl px-4 py-12">
          <h2 className="mb-6 text-2xl font-semibold">{text(s, "heading", locale)}</h2>
          <TestimonialCarousel items={items} />
        </section>
      );
    }
    case "newsletter": {
      const alignLeft = String(s.align ?? "center") === "left";
      return (
        <section className={`mx-auto max-w-3xl px-4 py-12 ${alignLeft ? "" : "text-center"}`}>
          <h2 className="text-2xl font-semibold">{text(s, "heading", locale)}</h2>
          <p className="mt-2 text-neutral-600">{text(s, "body", locale)}</p>
          <div className={`mt-6 max-w-md ${alignLeft ? "" : "mx-auto"}`}>
            <NewsletterForm buttonLabel={text(s, "buttonLabel", locale) || "Subscribe"} storeSlug={ctx.store.slug} />
          </div>
        </section>
      );
    }
    case "footer":
      return null; // footer chrome renders separately
    default:
      return null;
  }
}

export function SectionRenderer({ sections, ctx }: { sections: ThemeSection[]; ctx: StorefrontContext }) {
  const colors = themeColors(ctx);
  const themed = Boolean(colors.background || colors.foreground);
  return (
    <div style={themed ? { background: colors.background, color: colors.foreground } : undefined}>
      {sections.map((section) => (
        <div key={section.id} data-section-id={section.id} data-section-type={section.type}>
          {renderSection({ section, ctx })}
        </div>
      ))}
    </div>
  );
}

export { ProductCard, money, text };
