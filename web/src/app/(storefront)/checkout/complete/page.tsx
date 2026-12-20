import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { eq } from "drizzle-orm";
import * as schema from "@/lib/db/schema";
import { findStoreBySlug } from "@/lib/tenant-lookup";
import { withStore } from "@/lib/tenant";
import { stripeFor } from "@/lib/payments";
import { finalizeOrder } from "@/app/(storefront)/checkout-actions";

// Stripe redirect target after a hosted Checkout Session. The webhook is the
// authoritative source of truth; this page also finalizes idempotently so the
// buyer sees their order immediately in local/test setups.
export default async function CheckoutCompletePage({ searchParams }: PageProps<"/checkout/complete">) {
  const sp = await searchParams;
  const token = typeof sp.token === "string" ? sp.token : "";
  const sessionId = typeof sp.session_id === "string" ? sp.session_id : "";
  if (!token) redirect("/");

  const checkout = await (async () => {
    const { getDb } = await import("@/lib/db/client");
    const db = await getDb();
    const [row] = await db.select().from(schema.checkoutSessions).where(eq(schema.checkoutSessions.token, token)).limit(1);
    return row;
  })();
  if (!checkout) redirect("/");
  const store = await findStoreBySlug((await withStore(checkout.storeId, (tx) => tx.select().from(schema.stores).where(eq(schema.stores.id, checkout.storeId)).limit(1)))[0]?.slug ?? "demo");
  if (!store) redirect("/");

  // Verify with Stripe when real keys exist, otherwise trust the local flow.
  let paid = checkout.status === "completed";
  let paymentIntentId = `pi_sim_${token.slice(0, 16)}`;
  const stripe = stripeFor(store);
  if (stripe && sessionId) {
    const session = await stripe.checkout.sessions.retrieve(sessionId);
    paid = session.payment_status === "paid";
    paymentIntentId = typeof session.payment_intent === "string" ? session.payment_intent : session.id;
  }
  if (!paid) redirect(`/checkout?store=${store.slug}`);

  const orderNumber = await finalizeOrder({
    storeId: store.id,
    checkoutId: checkout.id,
    paymentIntentId,
    stripeSessionId: sessionId || null,
  });
  redirect(`/checkout/thanks?store=${store.slug}&order=${orderNumber ?? ""}`);
}
