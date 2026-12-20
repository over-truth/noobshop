import { afterEach, describe, expect, it } from "vitest";
import { createTestDb, setDbLockTimeout } from "@/lib/db/client";
import { withStore } from "@/lib/tenant";
import { runMaintenance } from "@/lib/maintenance";
import * as schema from "@/lib/db/schema";

// Regression test: before the fix, maintenance sent email inside a database
// transaction; on a single-connection Postgres the nested write deadlocked.
describe("scheduled maintenance", () => {
  afterEach(() => setDbLockTimeout(undefined));

  it("marks stale checkouts as abandoned and sends one recovery email", async () => {
    const { client, db } = await createTestDb();
    setDbLockTimeout(5_000);
    const [store] = await db.insert(schema.stores).values({ name: "Cron Store", slug: "cron" }).returning();
    const stale = new Date(Date.now() - 2 * 3600_000);
    await withStore(store.id, async (tx) => {
      const [checkout] = await tx
        .insert(schema.checkoutSessions)
        .values({ storeId: store.id, token: "stale-token", email: "shopper@example.com", totalCents: 4200, status: "open", updatedAt: stale })
        .returning();
      expect(checkout.status).toBe("open");
    });

    const first = await runMaintenance();
    expect(first.abandoned).toBeGreaterThanOrEqual(1);
    expect(first.emails).toBeGreaterThanOrEqual(1);

    // Idempotent: a second run sends nothing more.
    const second = await runMaintenance();
    expect(second.abandoned).toBe(0);
    expect(second.emails).toBe(0);

    const emails = await withStore(store.id, (tx) => tx.select().from(schema.emailMessages));
    expect(emails.length).toBe(1);
    expect(emails[0].kind).toBe("abandoned_cart");
    await client.close();
  });
});
