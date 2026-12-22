"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { and, eq, sql } from "drizzle-orm";
import * as schema from "@/lib/db/schema";
import { findStoreBySlug } from "@/lib/tenant-lookup";
import { withStore } from "@/lib/tenant";
import { CART_COOKIE_KEY } from "@/lib/storefront/load";
import { allocateOrderNumber, evaluateDiscount, pickShippingRate } from "@/lib/commerce";
import { checkoutContactSchema } from "@/lib/validation";
import { createCheckoutSession, simulatePayment } from "@/lib/payments";
import { sendEmail, orderConfirmationEmail } from "@/lib/email";
import { formatMoney, localized } from "@/lib/utils";
import { newToken } from "@/lib/crypto";
import { deliverWebhooksBestEffort } from "@/lib/webhook-dispatch";
import { computeTax, pickTaxRateBps } from "@/lib/tax";
import { planAcceptsOrders } from "@/lib/plans";

type CheckoutResult = { error?: string; orderNumber?: number };

// Creates the order from the cart, then either redirects to Stripe Checkout
// or (test mode) completes the order immediately.
export async function placeOrderAction(formData: FormData): Promise<CheckoutResult> {
  const slug = String(formData.get("store") ?? "demo");
  const store = await findStoreBySlug(slug);
  if (!store) return { error: "Store not found" };
  const jar = await cookies();
  const cartToken = jar.get(CART_COOKIE_KEY)?.value;
  if (!cartToken) return { error: "Your cart is empty" };

  const parsed = checkoutContactSchema.safeParse({
    email: formData.get("email"),
    shippingAddress: {
      firstName: formData.get("firstName"),
      lastName: formData.get("lastName"),
      address1: formData.get("address1"),
      address2: formData.get("address2") ?? "",
      city: formData.get("city"),
      province: formData.get("province") ?? "",
      postalCode: formData.get("postalCode") ?? "",
      country: formData.get("country"),
      phone: formData.get("phone") ?? "",
    },
    shippingRateId: formData.get("shippingRateId") || null,
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Please check the form" };
  const contact = parsed.data;

  const h = await headers();
  const host = h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (process.env.NODE_ENV === "production" ? "https" : "http");
  const baseUrl = `${proto}://${host}`;

  const prepared = await withStore(store.id, async (tx) => {
    const [cart] = await tx.select().from(schema.carts).where(eq(schema.carts.token, cartToken)).limit(1);
    if (!cart) return { error: "Your cart is empty" };

    // Plan gate: trial expiry and monthly order limits stop new checkouts.
    // findStoreBySlug returns defaults for plan fields, so read the real row.
    const [realStore] = await tx.select().from(schema.stores).where(eq(schema.stores.id, store.id)).limit(1);
    const monthStart = new Date();
    monthStart.setUTCDate(1);
    monthStart.setUTCHours(0, 0, 0, 0);
    const [{ value: monthlyOrders }] = await tx
      .select({ value: sql<number>`count(*)::int` })
      .from(schema.orders)
      .where(and(eq(schema.orders.storeId, store.id), sql`${schema.orders.placedAt} >= ${monthStart.toISOString()}`));
    const gate = planAcceptsOrders({
      plan: realStore?.plan ?? store.plan,
      subscriptionStatus: realStore?.subscriptionStatus ?? store.subscriptionStatus,
      trialEndsAt: realStore?.trialEndsAt ?? null,
      monthlyOrders: Number(monthlyOrders ?? 0),
    });
    if (gate) return { error: gate };
    const items = cart.items as { variantId: string; quantity: number; priceCents: number; title: string }[];
    if (items.length === 0) return { error: "Your cart is empty" };

    // Re-check stock and compute totals.
    let weight = 0;
    for (const item of items) {
      const [v] = await tx.select().from(schema.productVariants).where(eq(schema.productVariants.id, item.variantId)).limit(1);
      if (!v) return { error: `An item in your cart is no longer available: ${item.title}` };
      if (v.trackInventory && v.inventoryQty < item.quantity) return { error: `Not enough stock for ${item.title}` };
      weight += v.weightGrams * item.quantity;
    }

    const subtotal = items.reduce((n, i) => n + i.priceCents * i.quantity, 0);
    const discount = await evaluateDiscount(tx, store.id, cart.discountCode, subtotal);
    const rate = contact.shippingRateId
      ? (
          await tx
            .select()
            .from(schema.shippingRates)
            .where(and(eq(schema.shippingRates.id, contact.shippingRateId), eq(schema.shippingRates.storeId, store.id)))
            .limit(1)
        )[0]
      : await pickShippingRate(tx, store.id, contact.shippingAddress.country, weight, subtotal);
    const shipping = rate?.priceCents ?? 0;
    const discountCents = discount?.discountCents ?? 0;
    const [taxSettings] = await tx
      .select()
      .from(schema.taxSettings)
      .where(eq(schema.taxSettings.storeId, store.id))
      .limit(1);
    const taxIncluded = taxSettings?.taxIncluded ?? false;
    const { taxCents, totalCents: goodsTotal } = computeTax({
      subtotalCents: subtotal,
      discountCents,
      rateBps: pickTaxRateBps(taxSettings, contact.shippingAddress.country),
      taxIncluded,
    });
    const total = goodsTotal + shipping;

    const checkoutToken = newToken(16);
    const [checkout] = await tx
      .insert(schema.checkoutSessions)
      .values({
        storeId: store.id,
        token: checkoutToken,
        cartId: cart.id,
        email: contact.email,
        currency: store.baseCurrency,
        items,
        shippingAddress: contact.shippingAddress,
        shippingRateCents: shipping,
        subtotalCents: subtotal,
        discountCents,
        taxCents,
        totalCents: total,
        discountCode: discount?.code ?? null,
        status: "open",
      })
      .returning();
    return { checkout, items, subtotal, shipping, discountCents, taxCents, taxIncluded, total, rate };
  });

  if ("error" in prepared && prepared.error) return { error: prepared.error };
  if (!("checkout" in prepared) || !prepared.checkout) return { error: "Checkout could not be created" };
  const { checkout, items, subtotal, shipping, discountCents, taxCents, taxIncluded, total } = prepared;

  const stripeSession = await createCheckoutSession({
    store,
    lines: items.map((i) => ({ name: i.title, unitAmountCents: i.priceCents, quantity: i.quantity })),
    shippingCents: shipping,
    discountCents,
    // Included taxes are already inside item prices; exclusive taxes are a
    // separate Stripe line item so the charged total matches `total`.
    taxCents: taxIncluded ? 0 : taxCents,
    customerEmail: contact.email,
    checkoutToken: checkout.token,
    baseUrl,
    currency: store.baseCurrency,
  });

  if (stripeSession) {
    await withStore(store.id, (tx) =>
      tx.update(schema.checkoutSessions).set({ stripeSessionId: stripeSession.id }).where(eq(schema.checkoutSessions.id, checkout.id)),
    );
    redirect(stripeSession.url);
  }

  // Simulated test-mode payment: finalize the order immediately.
  const { paymentIntentId } = simulatePayment(checkout.token);
  const orderNumber = await finalizeOrder({
    storeId: store.id,
    checkoutId: checkout.id,
    paymentIntentId,
    stripeSessionId: null,
  });
  if (!orderNumber) return { error: "Order could not be created" };
  redirect(`/checkout/thanks?store=${store.slug}&order=${orderNumber}`);
}

// Shared by the simulated flow and the Stripe webhook.
export async function finalizeOrder(opts: {
  storeId: string;
  checkoutId: string;
  paymentIntentId: string;
  stripeSessionId: string | null;
}): Promise<number | null> {
  const result = await withStore(opts.storeId, async (tx) => {
    const [checkout] = await tx
      .select()
      .from(schema.checkoutSessions)
      .where(eq(schema.checkoutSessions.id, opts.checkoutId))
      .limit(1);
    if (!checkout || checkout.status === "completed") return null;
    const [store] = await tx.select().from(schema.stores).where(eq(schema.stores.id, opts.storeId)).limit(1);
    const items = checkout.items as { variantId: string; quantity: number; priceCents: number; title: string }[];
    const number = await allocateOrderNumber(tx, opts.storeId);

    const [order] = await tx
      .insert(schema.orders)
      .values({
        storeId: opts.storeId,
        number,
        email: checkout.email,
        currency: checkout.currency,
        subtotalCents: checkout.subtotalCents,
        shippingCents: checkout.shippingRateCents,
        discountCents: checkout.discountCents,
        taxCents: checkout.taxCents,
        totalCents: checkout.totalCents,
        financialStatus: "paid",
        fulfillmentStatus: "unfulfilled",
        shippingAddress: checkout.shippingAddress,
        discountCode: checkout.discountCode,
        stripePaymentIntentId: opts.paymentIntentId,
        stripeSessionId: opts.stripeSessionId,
        shippingMethod: "Standard",
      })
      .returning();

    for (const item of items) {
      const [v] = await tx.select().from(schema.productVariants).where(eq(schema.productVariants.id, item.variantId)).limit(1);
      await tx.insert(schema.orderItems).values({
        storeId: opts.storeId,
        orderId: order.id,
        variantId: item.variantId,
        productId: v?.productId ?? null,
        title: item.title,
        variantTitle: v?.title,
        sku: v?.sku,
        quantity: item.quantity,
        unitPriceCents: item.priceCents,
        totalCents: item.priceCents * item.quantity,
      });
      if (v && v.trackInventory) {
        await tx
          .update(schema.productVariants)
          .set({ inventoryQty: sql`greatest(${schema.productVariants.inventoryQty} - ${item.quantity}, 0)` })
          .where(eq(schema.productVariants.id, v.id));
      }
    }

    if (checkout.discountCode) {
      await tx
        .update(schema.discounts)
        .set({ usedCount: sql`${schema.discounts.usedCount} + 1` })
        .where(
          and(
            eq(schema.discounts.storeId, opts.storeId),
            sql`upper(${schema.discounts.code}) = ${checkout.discountCode.toUpperCase()}`,
          ),
        );
    }

    await tx
      .update(schema.checkoutSessions)
      .set({ status: "completed", updatedAt: new Date() })
      .where(eq(schema.checkoutSessions.id, checkout.id));
    await tx.update(schema.carts).set({ items: [] }).where(eq(schema.carts.id, checkout.cartId ?? "00000000-0000-0000-0000-000000000000"));
    await tx.update(schema.stores).set({ orderCount: sql`${schema.stores.orderCount} + 1` }).where(eq(schema.stores.id, opts.storeId));
    await tx
      .update(schema.abandonedCheckouts)
      .set({ recoveredOrderId: order.id })
      .where(eq(schema.abandonedCheckouts.checkoutId, checkout.id));

    return {
      number,
      orderId: order.id,
      totalCents: order.totalCents,
      currency: order.currency,
      email: checkout.email,
      items: items.map((i) => ({ title: i.title, quantity: i.quantity })),
      storeName: store?.name ?? "Store",
    };
  });

  // Side effects run outside the database transaction: the embedded Postgres
  // has a single connection, so nested queries inside a transaction deadlock.
  if (result) {
    if (result.email) {
      const email = orderConfirmationEmail(result.storeName, result.number, formatMoney(result.totalCents, result.currency), result.items);
      await sendEmail({ storeId: opts.storeId, kind: "order_confirmation", to: result.email, subject: email.subject, html: email.html });
    }
    await deliverWebhooksBestEffort(opts.storeId, "order.created", {
      orderId: result.orderId,
      number: result.number,
      totalCents: result.totalCents,
      currency: result.currency,
    });
  }
  return result?.number ?? null;
}
