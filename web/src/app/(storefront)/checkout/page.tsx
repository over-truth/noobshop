import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import * as schema from "@/lib/db/schema";
import { findStoreBySlug } from "@/lib/tenant-lookup";
import { withStore } from "@/lib/tenant";
import { CART_COOKIE_KEY } from "@/lib/storefront/load";
import { evaluateDiscount, pickShippingRate } from "@/lib/commerce";
import { decryptSecret } from "@/lib/crypto";
import { formatMoney } from "@/lib/utils";
import { CheckoutForm } from "@/lib/theme/checkout-form";
import { isLiveStripe } from "@/lib/payments";
import { computeTax, pickTaxRateBps } from "@/lib/tax";

export default async function CheckoutPage({ searchParams }: PageProps<"/checkout">) {
  const sp = await searchParams;
  const slug = typeof sp.store === "string" ? sp.store : "demo";
  const store = await findStoreBySlug(slug);
  if (!store) notFound();
  const jar = await cookies();
  const token = jar.get(CART_COOKIE_KEY)?.value;
  if (!token) redirect(`/cart?store=${slug}`);

  const data = await withStore(store.id, async (tx) => {
    const [cart] = await tx.select().from(schema.carts).where(eq(schema.carts.token, token)).limit(1);
    if (!cart || ((cart.items as unknown[]) ?? []).length === 0) return null;
    const items = cart.items as { variantId: string; quantity: number; priceCents: number; title: string }[];
    const subtotal = items.reduce((n, i) => n + i.priceCents * i.quantity, 0);
    const discount = await evaluateDiscount(tx, store.id, cart.discountCode, subtotal);
    const rates = await tx.select().from(schema.shippingRates).where(eq(schema.shippingRates.storeId, store.id));
    const [taxSettings] = await tx.select().from(schema.taxSettings).where(eq(schema.taxSettings.storeId, store.id)).limit(1);
    return { cart, items, subtotal, discount, rates, taxSettings };
  });
  if (!data) redirect(`/cart?store=${slug}`);

  const { items, subtotal, discount, rates, taxSettings } = data;
  const discountCents = discount?.discountCents ?? 0;
  const defaultRate = await withStore(store.id, (tx) => pickShippingRate(tx, store.id, "US", 0, subtotal));
  const shipping = defaultRate?.priceCents ?? 0;
  // Estimated with the US/default rate (the shipping estimate above does the
  // same); the final tax is computed from the actual shipping country.
  const taxIncluded = taxSettings?.taxIncluded ?? false;
  const { taxCents, totalCents: goodsTotal } = computeTax({
    subtotalCents: subtotal,
    discountCents,
    rateBps: pickTaxRateBps(taxSettings, "US"),
    taxIncluded,
  });
  const total = goodsTotal + shipping;
  const stripeReady = Boolean(decryptSecret(store.stripeSecretKeyEnc) && store.stripePublishableKey);

  return (
    <div className="mx-auto grid max-w-5xl gap-10 px-4 py-10 md:grid-cols-[1fr_360px]">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight">Checkout</h1>
        <CheckoutForm
          storeSlug={store.slug}
          rates={rates.map((r) => ({ id: r.id, name: r.name, priceCents: r.priceCents, countryCodes: r.countryCodes as string[] }))}
          currency={store.baseCurrency}
          stripeReady={stripeReady}
          liveMode={isLiveStripe(store.stripeMode)}
        />
      </div>
      <aside className="space-y-4 rounded-xl border p-6">
        <h2 className="font-medium">Order summary</h2>
        <ul className="space-y-2 text-sm">
          {items.map((i) => (
            <li key={i.variantId} className="flex justify-between gap-2">
              <span>{i.title} × {i.quantity}</span>
              <span>{formatMoney(i.priceCents * i.quantity, store.baseCurrency)}</span>
            </li>
          ))}
        </ul>
        <dl className="space-y-1 border-t pt-3 text-sm">
          <div className="flex justify-between"><dt>Subtotal</dt><dd>{formatMoney(subtotal, store.baseCurrency)}</dd></div>
          {discountCents > 0 && (
            <div className="flex justify-between text-green-700"><dt>Discount {discount?.code}</dt><dd>-{formatMoney(discountCents, store.baseCurrency)}</dd></div>
          )}
          <div className="flex justify-between"><dt>Shipping</dt><dd>{shipping === 0 ? "Free" : formatMoney(shipping, store.baseCurrency)}</dd></div>
          {taxCents > 0 && (
            <div className="flex justify-between"><dt>{taxIncluded ? "Tax (included)" : "Estimated tax"}</dt><dd>{formatMoney(taxCents, store.baseCurrency)}</dd></div>
          )}
          <div className="flex justify-between border-t pt-2 text-base font-medium"><dt>Total</dt><dd>{formatMoney(total, store.baseCurrency)}</dd></div>
        </dl>
        {!stripeReady && (
          <p className="rounded-md bg-amber-50 p-3 text-xs text-amber-800">
            This store has not connected Stripe yet. The merchant must add Stripe keys in the dashboard before payments can be
            taken.
          </p>
        )}
      </aside>
    </div>
  );
}
