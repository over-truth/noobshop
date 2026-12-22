import Stripe from "stripe";
import { and, eq } from "drizzle-orm";
import * as schema from "@/lib/db/schema";
import { getDb } from "@/lib/db/client";
import { findCheckoutSessionByToken, findStoreById } from "@/lib/tenant-lookup";
import { withStore } from "@/lib/tenant";
import { decryptSecret } from "@/lib/crypto";
import { finalizeOrder } from "@/app/(storefront)/checkout-actions";

// Stripe webhook for merchant-owned accounts:
// POST /api/stripe/webhook   (configure this URL in each merchant's Stripe dashboard)
// The merchant's webhook signing secret is stored encrypted on the store.
export async function POST(request: Request) {
  const payload = await request.text();
  const signature = request.headers.get("stripe-signature");
  if (!signature) return new Response("missing signature", { status: 400 });

  // Identify which store a webhook belongs to: event metadata carries the
  // store id for checkout sessions we created; otherwise verify against every
  // store with a configured webhook secret.
  const db = await getDb();
  const stores = await db.select().from(schema.stores);
  const hintedStoreId = tryExtractStoreId(payload);

  let event: Stripe.Event | null = null;
  let store = hintedStoreId ? await findStoreById(hintedStoreId) : undefined;
  const candidates = store ? [store] : stores;
  for (const candidate of candidates) {
    const secret = decryptSecret(candidate.stripeWebhookSecretEnc);
    if (!secret) continue;
    try {
      event = Stripe.webhooks.constructEvent(payload, signature, secret);
      store = candidate;
      break;
    } catch {
      // try the next store
    }
  }
  if (!event || !store) return new Response("invalid signature", { status: 400 });

  if (event.type === "checkout.session.completed") {
    const session = event.data.object as Stripe.Checkout.Session;
    const checkoutToken = session.metadata?.checkoutToken;
    if (checkoutToken) {
      const checkout = await findCheckoutSessionByToken(checkoutToken);
      if (checkout) {
        await finalizeOrder({
          storeId: store.id,
          checkoutId: checkout.id,
          paymentIntentId: typeof session.payment_intent === "string" ? session.payment_intent : session.id,
          stripeSessionId: session.id,
        });
      }
    }
  }
  if (event.type === "charge.refunded") {
    const charge = event.data.object as Stripe.Charge;
    await withStore(store.id, (tx) =>
      tx
        .update(schema.orders)
        .set({ financialStatus: charge.refunded ? "refunded" : "partially_refunded" })
        .where(
          and(
            eq(schema.orders.stripePaymentIntentId, String(charge.payment_intent ?? "")),
            eq(schema.orders.storeId, store.id),
          ),
        ),
    );
  }
  return new Response(JSON.stringify({ received: true }), { headers: { "content-type": "application/json" } });
}

function tryExtractStoreId(payload: string): string | null {
  try {
    const parsed = JSON.parse(payload) as { data?: { object?: { metadata?: { storeId?: string } } } };
    return parsed.data?.object?.metadata?.storeId ?? null;
  } catch {
    return null;
  }
}
