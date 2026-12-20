import Stripe from "stripe";
import { decryptSecret } from "./crypto";
import type { StoreRow } from "./tenant";

// Payments are merchant-owned: each store brings its own Stripe keys.
// When a real Stripe key is configured we create a hosted Checkout Session;
// without one (or with a placeholder key) we fall back to a simulated
// test-mode payment so the whole flow stays testable end to end.

export function isLiveStripe(mode: string): boolean {
  return mode === "live";
}

export function stripeFor(store: StoreRow): Stripe | null {
  const secret = decryptSecret(store.stripeSecretKeyEnc);
  if (!secret || !store.stripePublishableKey) return null;
  // Placeholder keys (documented as "sk_test_placeholder") have no real
  // network endpoint; treat them as not configured for Stripe calls.
  if (secret.startsWith("sk_test_placeholder")) return null;
  return new Stripe(secret);
}

export type CheckoutLine = { name: string; unitAmountCents: number; quantity: number };

export async function createCheckoutSession(opts: {
  store: StoreRow;
  lines: CheckoutLine[];
  shippingCents: number;
  discountCents: number;
  customerEmail: string;
  checkoutToken: string;
  baseUrl: string;
  currency: string;
}): Promise<{ url: string; id: string } | null> {
  const stripe = stripeFor(opts.store);
  if (!stripe) return null;
  const session = await stripe.checkout.sessions.create(
    {
      mode: "payment",
      customer_email: opts.customerEmail,
      line_items: opts.lines.map((l) => ({
        price_data: {
          currency: opts.currency.toLowerCase(),
          product_data: { name: l.name },
          unit_amount: l.unitAmountCents,
        },
        quantity: l.quantity,
      })),
      success_url: `${opts.baseUrl}/checkout/complete?token=${opts.checkoutToken}&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${opts.baseUrl}/checkout?store=${opts.store.slug}&canceled=1`,
      metadata: { storeId: opts.store.id, checkoutToken: opts.checkoutToken },
      ...(opts.shippingCents > 0
        ? {
            shipping_options: [
              {
                shipping_rate_data: {
                  type: "fixed_amount",
                  fixed_amount: { amount: opts.shippingCents, currency: opts.currency.toLowerCase() },
                  display_name: "Shipping",
                },
              },
            ],
          }
        : {}),
    },
    { idempotencyKey: `checkout-${opts.checkoutToken}` },
  );
  return session.url ? { url: session.url, id: session.id } : null;
}

// Simulated payment for local/test mode without real Stripe credentials.
export function simulatePayment(checkoutToken: string): { paymentIntentId: string } {
  return { paymentIntentId: `pi_sim_${checkoutToken.slice(0, 16)}` };
}

export async function refundViaStripe(store: StoreRow, paymentIntentId: string | null, amountCents: number): Promise<{ stripeRefundId: string } | { error: string }> {
  const stripe = stripeFor(store);
  if (!stripe || !paymentIntentId || paymentIntentId.startsWith("pi_sim_")) {
    return { stripeRefundId: `re_sim_${Date.now()}` };
  }
  try {
    const refund = await stripe.refunds.create({ payment_intent: paymentIntentId, amount: amountCents }, { idempotencyKey: `refund-${paymentIntentId}-${amountCents}-${Date.now()}` });
    return { stripeRefundId: refund.id };
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Stripe refund failed" };
  }
}
