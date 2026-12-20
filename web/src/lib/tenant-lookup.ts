import { sql } from "drizzle-orm";
import { getDb, rawQuery } from "./db/client";
import * as schema from "./db/schema";

// Read-only storefront lookup by slug through the tenant-safe function.
export async function findStoreBySlug(slug: string): Promise<typeof schema.stores.$inferSelect | undefined> {
  const db = await getDb();
  const rows = await rawQuery<Record<string, unknown>>(db, sql`select * from noobshop_store_by_slug(${slug})`);
  const row = rows[0];
  if (!row) return undefined;
  // The function exposes only public storefront fields; fill defaults for the rest.
  return {
    id: String(row.id),
    name: String(row.name),
    slug: String(row.slug),
    description: (row.description as string | null) ?? null,
    logoUrl: (row.logo_url as string | null) ?? null,
    contactEmail: (row.contact_email as string | null) ?? null,
    baseCurrency: String(row.base_currency ?? "USD"),
    locale: String(row.locale ?? "en"),
    country: String(row.country ?? "US"),
    plan: "starter",
    trialEndsAt: null,
    subscriptionStatus: "trialing",
    stripeCustomerId: null,
    stripeSubscriptionId: null,
    orderCount: 0,
    stripeSecretKeyEnc: null,
    stripePublishableKey: null,
    stripeWebhookSecretEnc: null,
    stripeMode: "test",
    settings: (row.settings as Record<string, unknown>) ?? {},
    createdAt: new Date(),
    updatedAt: new Date(),
  } satisfies typeof schema.stores.$inferSelect;
}

export async function findStoreByHostname(hostname: string): Promise<typeof schema.stores.$inferSelect | undefined> {
  const db = await getDb();
  const rows = await rawQuery<Record<string, unknown>>(db, sql`select * from noobshop_store_by_hostname(${hostname})`);
  const row = rows[0];
  if (!row) return undefined;
  const base = await findStoreBySlug(String(row.slug));
  return base;
}

export async function findStoreById(id: string): Promise<typeof schema.stores.$inferSelect | undefined> {
  const db = await getDb();
  const [row] = await db.select().from(schema.stores).where(sql`${schema.stores.id} = ${id}`).limit(1);
  return row;
}
