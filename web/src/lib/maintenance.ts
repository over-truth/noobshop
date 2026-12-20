import { eq, and, sql } from "drizzle-orm";
import * as schema from "@/lib/db/schema";
import { getDb } from "@/lib/db/client";
import { withStore } from "@/lib/tenant";
import { sendEmail, abandonedCartEmail } from "@/lib/email";

// Scheduled maintenance, called by GET /api/cron with CRON_SECRET:
// - marks stale open checkouts as abandoned
// - sends one recovery email per abandoned checkout
//
// Email sending happens outside the database transactions: the embedded
// Postgres has a single connection and sendEmail itself writes to the DB.
export async function runMaintenance(): Promise<{ abandoned: number; emails: number }> {
  const db = await getDb();
  const stores = await db.select({ id: schema.stores.id }).from(schema.stores);
  let abandoned = 0;
  let emails = 0;

  for (const { id: storeId } of stores) {
    const marked = await withStore(storeId, async (tx) => {
      const cutoff = new Date(Date.now() - 60 * 60_000);
      const open = await tx
        .select()
        .from(schema.checkoutSessions)
        .where(and(eq(schema.checkoutSessions.status, "open"), sql`${schema.checkoutSessions.updatedAt} < ${cutoff}`));
      let count = 0;
      for (const checkout of open) {
        if (!checkout.email) continue;
        await tx.update(schema.checkoutSessions).set({ status: "abandoned" }).where(eq(schema.checkoutSessions.id, checkout.id));
        await tx
          .insert(schema.abandonedCheckouts)
          .values({ storeId, checkoutId: checkout.id, email: checkout.email, totalCents: checkout.totalCents, currency: checkout.currency })
          .onConflictDoNothing();
        count++;
      }
      return count;
    });
    abandoned += marked;

    const info = await withStore(storeId, async (tx) => {
      const [store] = await tx.select().from(schema.stores).where(eq(schema.stores.id, storeId)).limit(1);
      const pending = await tx
        .select()
        .from(schema.abandonedCheckouts)
        .where(
          and(
            eq(schema.abandonedCheckouts.storeId, storeId),
            sql`${schema.abandonedCheckouts.recoveryEmailSentAt} is null`,
            sql`${schema.abandonedCheckouts.recoveredOrderId} is null`,
          ),
        );
      return { store, pending };
    });

    for (const row of info.pending) {
      if (!row.email) continue;
      const email = abandonedCartEmail(
        info.store?.name ?? "Store",
        `${process.env.APP_URL ?? "http://localhost:3000"}/checkout?store=${info.store?.slug ?? "demo"}`,
        `${row.currency} ${(row.totalCents / 100).toFixed(2)}`,
      );
      await sendEmail({ storeId, kind: "abandoned_cart", to: row.email, subject: email.subject, html: email.html });
      await withStore(storeId, (tx) =>
        tx.update(schema.abandonedCheckouts).set({ recoveryEmailSentAt: new Date() }).where(eq(schema.abandonedCheckouts.id, row.id)),
      );
      emails++;
    }
  }
  return { abandoned, emails };
}
