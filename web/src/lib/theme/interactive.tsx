"use client";

import { useActionState, useState } from "react";
import { addToCartAction, subscribeAction } from "@/app/(storefront)/actions";

type CartState = { ok?: boolean; error?: string; message?: string } | null;

export function AddToCartForm({
  variantId,
  disabled,
  label = "Add to cart",
  storeSlug,
}: {
  variantId: string;
  disabled?: boolean;
  label?: string;
  storeSlug?: string;
}) {
  const [state, formAction, pending] = useActionState(async (_prev: CartState, formData: FormData) => {
    const result = await addToCartAction(formData);
    return result;
  }, null as CartState);
  return (
    <form action={formAction} className="space-y-2">
      <input type="hidden" name="variantId" value={variantId} />
      <input type="hidden" name="quantity" value={1} />
      <input type="hidden" name="store" value={storeSlug ?? ""} />
      <button
        type="submit"
        disabled={disabled || pending}
        className="w-full rounded-full bg-neutral-900 px-6 py-3 text-sm font-medium text-white disabled:cursor-not-allowed disabled:opacity-40"
      >
        {pending ? "Adding..." : disabled ? "Sold out" : label}
      </button>
      {state?.error && <p className="text-xs text-red-600">{state.error}</p>}
      {state?.ok && <p className="text-xs text-green-700">Added to cart</p>}
    </form>
  );
}

export function VariantPicker({
  variants,
  currencyRate,
  currency,
  storeSlug,
}: {
  variants: { id: string; title: string; optionValues: { name: string; value: string }[]; priceCents: number; inventoryQty: number; trackInventory: boolean }[];
  currencyRate: number;
  currency: string;
  storeSlug?: string;
}) {
  const [selected, setSelected] = useState(0);
  const variant = variants[selected] ?? variants[0];
  const soldOut = variant ? variant.trackInventory && variant.inventoryQty <= 0 : true;
  const price = new Intl.NumberFormat("en-US", { style: "currency", currency }).format((variant?.priceCents ?? 0) / 100 * currencyRate);
  return (
    <div className="space-y-4">
      {variants.length > 1 && (
        <div className="flex flex-wrap gap-2">
          {variants.map((v, i) => (
            <button
              key={v.id}
              type="button"
              onClick={() => setSelected(i)}
              className={`rounded-full border px-4 py-2 text-sm ${i === selected ? "border-neutral-900 bg-neutral-900 text-white" : "border-neutral-300"}`}
            >
              {v.title}
            </button>
          ))}
        </div>
      )}
      <p className="text-2xl font-medium">{price}</p>
      <AddToCartForm variantId={variant?.id ?? ""} disabled={soldOut} storeSlug={storeSlug} />
    </div>
  );
}

export function TestimonialCarousel({ items }: { items: { quote: string; author: string }[] }) {
  const [index, setIndex] = useState(0);
  if (items.length === 0) return null;
  const item = items[index % items.length];
  return (
    <div className="rounded-xl bg-neutral-100 p-8 text-center">
      <p className="mx-auto max-w-2xl text-lg italic">“{item.quote}”</p>
      <p className="mt-4 text-sm text-neutral-500">— {item.author}</p>
      <div className="mt-6 flex justify-center gap-2">
        {items.map((_, i) => (
          <button
            key={i}
            type="button"
            aria-label={`Testimonial ${i + 1}`}
            onClick={() => setIndex(i)}
            className={`h-2 w-2 rounded-full ${i === index % items.length ? "bg-neutral-900" : "bg-neutral-300"}`}
          />
        ))}
      </div>
    </div>
  );
}

export function NewsletterForm({ buttonLabel, storeSlug }: { buttonLabel: string; storeSlug?: string }) {
  const [state, formAction, pending] = useActionState(async (_prev: { ok?: boolean; error?: string } | null, formData: FormData) => {
    return subscribeAction(formData);
  }, null as { ok?: boolean; error?: string } | null);
  return (
    <form action={formAction} className="flex gap-2">
      <input type="hidden" name="store" value={storeSlug ?? ""} />
      <input type="email" name="email" required placeholder="you@example.com" className="flex-1 rounded-full border px-4 py-3 text-sm" />
      <button type="submit" disabled={pending} className="rounded-full bg-neutral-900 px-6 py-3 text-sm text-white disabled:opacity-50">
        {pending ? "..." : buttonLabel}
      </button>
      {state?.ok && <span className="sr-only">Subscribed</span>}
      {state?.error && <p className="text-xs text-red-600">{state.error}</p>}
    </form>
  );
}
