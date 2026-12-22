import { and, eq } from "drizzle-orm";
import * as schema from "./db/schema";
import { withStore } from "./tenant";
import { deliverWebhook, topicsMatch } from "./webhooks";

// Queues and delivers webhook events for a store. Delivery failures are
// recorded and never break the originating commerce flow.
export async function deliverWebhooksBestEffort(storeId: string, topic: string, payload: unknown): Promise<void> {
  try {
    const endpoints = await withStore(storeId, (tx) =>
      tx
        .select()
        .from(schema.webhookEndpoints)
        .where(and(eq(schema.webhookEndpoints.active, true), eq(schema.webhookEndpoints.storeId, storeId))),
    );
    for (const endpoint of endpoints) {
      if (!topicsMatch(endpoint.topics, topic)) continue;
      const [delivery] = await withStore(storeId, (tx) =>
        tx
          .insert(schema.webhookDeliveries)
          .values({ storeId, endpointId: endpoint.id, topic, payload: payload as object, status: "pending" })
          .returning(),
      );
      const result = await deliverWebhook(endpoint, topic, payload);
      await withStore(storeId, (tx) =>
        tx
          .update(schema.webhookDeliveries)
          .set({ status: result.status, attempts: result.attempts, lastError: result.error ?? null })
          .where(eq(schema.webhookDeliveries.id, delivery.id)),
      );
    }
  } catch {
    // Best effort: never fail the caller because of webhook delivery.
  }
}
