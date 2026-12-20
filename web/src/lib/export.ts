import { withStore } from "./tenant";
import * as schema from "./db/schema";

// Exports every tenant-scoped record for a store. Media URLs are included as
// references so the merchant can migrate assets to their own storage.
export async function exportStoreData(storeId: string) {
  return withStore(storeId, async (tx) => {
    const [
      storeRow,
      products,
      variants,
      collections,
      orders,
      orderItems,
      fulfillments,
      refunds,
      discounts,
      subscribers,
      pages,
      themes,
      shippingProfiles,
      shippingRates,
      taxSettings,
      currencyRates,
      popups,
      customers,
    ] = await Promise.all([
      tx.select().from(schema.stores),
      tx.select().from(schema.products),
      tx.select().from(schema.productVariants),
      tx.select().from(schema.collections),
      tx.select().from(schema.orders),
      tx.select().from(schema.orderItems),
      tx.select().from(schema.fulfillments),
      tx.select().from(schema.refunds),
      tx.select().from(schema.discounts),
      tx.select().from(schema.emailSubscribers),
      tx.select().from(schema.pages),
      tx.select().from(schema.themes),
      tx.select().from(schema.shippingProfiles),
      tx.select().from(schema.shippingRates),
      tx.select().from(schema.taxSettings),
      tx.select().from(schema.currencyRates),
      tx.select().from(schema.popups),
      tx.selectDistinct({ email: schema.orders.email }).from(schema.orders),
    ]);
    // Never export secrets (Stripe keys, API key hashes, session tokens).
    const store = storeRow.map((s) => {
      const { stripeSecretKeyEnc, stripeWebhookSecretEnc, stripePublishableKey, ...safe } = s;
      return safe;
    });
    return {
      format: "noobshop-export/v1",
      exportedAt: new Date().toISOString(),
      store,
      products,
      productVariants: variants,
      collections,
      orders,
      orderItems,
      fulfillments,
      refunds,
      discounts,
      emailSubscribers: subscribers,
      pages,
      themes,
      shippingProfiles,
      shippingRates,
      taxSettings,
      currencyRates,
      popups,
      customerEmails: customers.map((c) => c.email).filter(Boolean),
    };
  });
}
