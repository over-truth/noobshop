import { eq } from "drizzle-orm";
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
      tx.select().from(schema.stores).where(eq(schema.stores.id, storeId)),
      tx.select().from(schema.products).where(eq(schema.products.storeId, storeId)),
      tx.select().from(schema.productVariants).where(eq(schema.productVariants.storeId, storeId)),
      tx.select().from(schema.collections).where(eq(schema.collections.storeId, storeId)),
      tx.select().from(schema.orders).where(eq(schema.orders.storeId, storeId)),
      tx.select().from(schema.orderItems).where(eq(schema.orderItems.storeId, storeId)),
      tx.select().from(schema.fulfillments).where(eq(schema.fulfillments.storeId, storeId)),
      tx.select().from(schema.refunds).where(eq(schema.refunds.storeId, storeId)),
      tx.select().from(schema.discounts).where(eq(schema.discounts.storeId, storeId)),
      tx.select().from(schema.emailSubscribers).where(eq(schema.emailSubscribers.storeId, storeId)),
      tx.select().from(schema.pages).where(eq(schema.pages.storeId, storeId)),
      tx.select().from(schema.themes).where(eq(schema.themes.storeId, storeId)),
      tx.select().from(schema.shippingProfiles).where(eq(schema.shippingProfiles.storeId, storeId)),
      tx.select().from(schema.shippingRates).where(eq(schema.shippingRates.storeId, storeId)),
      tx.select().from(schema.taxSettings).where(eq(schema.taxSettings.storeId, storeId)),
      tx.select().from(schema.currencyRates).where(eq(schema.currencyRates.storeId, storeId)),
      tx.select().from(schema.popups).where(eq(schema.popups.storeId, storeId)),
      tx.selectDistinct({ email: schema.orders.email }).from(schema.orders).where(eq(schema.orders.storeId, storeId)),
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
