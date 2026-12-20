import Link from "next/link";
import { notFound } from "next/navigation";
import { cookies } from "next/headers";
import { eq } from "drizzle-orm";
import * as schema from "@/lib/db/schema";
import { withStore } from "@/lib/tenant";
import { findStoreBySlug } from "@/lib/tenant-lookup";
import { CART_COOKIE_KEY } from "@/lib/storefront/load";
import { formatMoney } from "@/lib/utils";
import { RemoveFromCartButton } from "@/lib/theme/cart-buttons";
import { DiscountForm } from "@/lib/theme/discount-form";

export default async function CartPage({ searchParams }: PageProps<"/cart">) {
  const sp = await searchParams;
  const slug = typeof sp.store === "string" ? sp.store : null;
  const store = slug ? await findStoreBySlug(slug) : await findStoreBySlug("demo");
  if (!store) notFound();
  const jar = await cookies();
  const token = jar.get(CART_COOKIE_KEY)?.value;
  const cart = token
    ? await withStore(store.id, async (tx) => {
        const [row] = await tx.select().from(schema.carts).where(eq(schema.carts.token, token)).limit(1);
        return row;
      })
    : undefined;
  const items = (cart?.items as { variantId: string; quantity: number; priceCents: number; title: string }[]) ?? [];
  const subtotal = items.reduce((n, i) => n + i.priceCents * i.quantity, 0);
  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <h1 className="text-3xl font-semibold tracking-tight">Your cart</h1>
      {items.length === 0 ? (
        <p className="mt-8 text-neutral-500">
          Your cart is empty. <Link href="/" className="underline">Continue shopping</Link>
        </p>
      ) : (
        <div className="mt-8 space-y-6">
          <ul className="divide-y rounded-lg border">
            {items.map((item) => (
              <li key={item.variantId} className="flex items-center justify-between gap-4 p-4">
                <div>
                  <p className="font-medium">{item.title}</p>
                  <p className="text-sm text-neutral-500">
                    {formatMoney(item.priceCents, store.baseCurrency)} × {item.quantity}
                  </p>
                </div>
                <div className="flex items-center gap-4">
                  <span className="text-sm">{formatMoney(item.priceCents * item.quantity, store.baseCurrency)}</span>
                  <RemoveFromCartButton variantId={item.variantId} storeSlug={store.slug} />
                </div>
              </li>
            ))}
          </ul>
          <DiscountForm storeSlug={store.slug} currentCode={cart?.discountCode} />
          <div className="flex justify-between text-lg font-medium">
            <span>Subtotal</span>
            <span>{formatMoney(subtotal, store.baseCurrency)}</span>
          </div>
          <Link
            href={`/checkout?store=${store.slug}`}
            className="block rounded-full bg-neutral-900 px-6 py-3 text-center text-sm font-medium text-white"
          >
            Checkout
          </Link>
        </div>
      )}
    </div>
  );
}
