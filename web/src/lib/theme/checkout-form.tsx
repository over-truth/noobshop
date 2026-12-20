"use client";

import { useActionState, useState } from "react";
import { placeOrderAction } from "@/app/(storefront)/checkout-actions";
import { formatMoney } from "@/lib/utils";

type Rate = { id: string; name: string; priceCents: number; countryCodes: string[] };

const COUNTRIES = [
  ["US", "United States"],
  ["GB", "United Kingdom"],
  ["CA", "Canada"],
  ["AU", "Australia"],
  ["DE", "Germany"],
  ["FR", "France"],
  ["JP", "Japan"],
  ["SG", "Singapore"],
  ["HK", "Hong Kong"],
  ["CN", "China"],
] as const;

export function CheckoutForm({
  storeSlug,
  rates,
  currency,
  stripeReady,
  liveMode,
}: {
  storeSlug: string;
  rates: Rate[];
  currency: string;
  stripeReady: boolean;
  liveMode: boolean;
}) {
  const [country, setCountry] = useState("US");
  const [state, formAction, pending] = useActionState(
    async (_prev: { error?: string } | null, formData: FormData) => placeOrderAction(formData),
    null as { error?: string } | null,
  );
  const applicable = rates.filter((r) => r.countryCodes.includes("*") || r.countryCodes.includes(country));
  return (
    <form action={formAction} className="mt-8 space-y-6">
      <input type="hidden" name="store" value={storeSlug} />
      <fieldset className="space-y-3">
        <legend className="text-lg font-medium">Contact</legend>
        <input name="email" type="email" required placeholder="Email" className="w-full rounded-lg border px-4 py-3 text-sm" />
      </fieldset>
      <fieldset className="space-y-3">
        <legend className="text-lg font-medium">Shipping address</legend>
        <div className="grid grid-cols-2 gap-3">
          <input name="firstName" required placeholder="First name" className="rounded-lg border px-4 py-3 text-sm" />
          <input name="lastName" required placeholder="Last name" className="rounded-lg border px-4 py-3 text-sm" />
        </div>
        <input name="address1" required placeholder="Address" className="w-full rounded-lg border px-4 py-3 text-sm" />
        <input name="address2" placeholder="Apartment, suite (optional)" className="w-full rounded-lg border px-4 py-3 text-sm" />
        <div className="grid grid-cols-2 gap-3">
          <input name="city" required placeholder="City" className="rounded-lg border px-4 py-3 text-sm" />
          <input name="province" placeholder="State / Province" className="rounded-lg border px-4 py-3 text-sm" />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <input name="postalCode" placeholder="Postal code" className="rounded-lg border px-4 py-3 text-sm" />
          <select
            name="country"
            value={country}
            onChange={(e) => setCountry(e.target.value)}
            className="rounded-lg border px-4 py-3 text-sm"
          >
            {COUNTRIES.map(([code, label]) => (
              <option key={code} value={code}>{label}</option>
            ))}
          </select>
        </div>
        <input name="phone" placeholder="Phone (optional)" className="w-full rounded-lg border px-4 py-3 text-sm" />
      </fieldset>
      <fieldset className="space-y-2">
        <legend className="text-lg font-medium">Shipping method</legend>
        {applicable.length === 0 && <p className="text-sm text-neutral-500">No shipping rate for this country. Contact the store.</p>}
        {applicable.map((r) => (
          <label key={r.id} className="flex items-center justify-between rounded-lg border px-4 py-3 text-sm">
            <span className="flex items-center gap-3">
              <input type="radio" name="shippingRateId" value={r.id} defaultChecked={r === applicable[0]} />
              {r.name}
            </span>
            <span>{r.priceCents === 0 ? "Free" : formatMoney(r.priceCents, currency)}</span>
          </label>
        ))}
      </fieldset>
      {state?.error && <p className="rounded-md bg-red-50 p-3 text-sm text-red-700">{state.error}</p>}
      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-full bg-neutral-900 px-6 py-3 text-sm font-medium text-white disabled:opacity-50"
      >
        {pending ? "Processing..." : stripeReady ? "Continue to payment" : "Place order (test mode)"}
      </button>
      <p className="text-center text-xs text-neutral-400">
        {stripeReady
          ? liveMode
            ? "Payments are processed securely by Stripe."
            : "Test mode: no real money will be charged."
          : "Stripe is not connected yet: this checkout runs in simulated test mode."}
      </p>
    </form>
  );
}
