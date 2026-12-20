import { sql } from "drizzle-orm";
import type { PgTransaction } from "drizzle-orm/pg-core";
import type { PgliteQueryResultHKT } from "drizzle-orm/pglite";
import { getDb, withDbLock, rawQuery, type Db } from "./db/client";
import * as schema from "./db/schema";

export type TenantTx = PgTransaction<PgliteQueryResultHKT, typeof schema, any>;

// Every tenant-scoped query runs inside a transaction that first sets the
// session variable read by the RLS policies (app.store_id).
export async function withStore<T>(storeId: string, fn: (tx: TenantTx) => Promise<T>): Promise<T> {
  const db = await getDb();
  // The whole transaction holds the database lock (single embedded connection).
  return withDbLock(() =>
    db.transaction(async (tx) => {
      await tx.execute(sql`select set_config('app.store_id', ${storeId}, true)`);
      return fn(tx);
    }),
  );
}

export type StoreRow = typeof schema.stores.$inferSelect;

// Store lookups that must work before a tenant is known live in
// ./tenant-lookup.ts (they go through SECURITY DEFINER functions).

export async function nextOrderNumber(storeId: string): Promise<number> {
  return withStore(storeId, async (tx) => {
    const rows = await rawQuery<{ n: number }>(tx as unknown as Db, sql`select coalesce(max(number), 1000) + 1 as n from orders where store_id = ${storeId}`);
    return Number(rows[0]?.n ?? 1001);
  });
}
