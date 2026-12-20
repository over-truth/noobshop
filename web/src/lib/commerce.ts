import { randomInt } from "node:crypto";
import { and, eq, sql } from "drizzle-orm";
import type { TenantTx } from "./tenant";
import * as schema from "./db/schema";
import { discountEvaluation } from "./commerce-rules";
import { rawQuery } from "./db/client";

// Tenant-scoped sequence for human-facing order numbers (1001, 1002, ...).
export async function allocateOrderNumber(tx: TenantTx, storeId: string): Promise<number> {
  const rows = await rawQuery<{ n: number }>(
    tx as unknown as import("./db/client").Db,
    sql`select coalesce(max(number), 1000) + 1 as n from orders where store_id = ${storeId}`,
  );
  return Number(rows[0]?.n ?? 1001);
}

// Validates a discount for a given subtotal and returns the discount in cents.
export async function evaluateDiscount(
  tx: TenantTx,
  storeId: string,
  code: string | null | undefined,
  subtotalCents: number,
): Promise<{ code: string; discountCents: number; discountId: string } | null> {
  if (!code) return null;
  const [row] = await tx
    .select()
    .from(schema.discounts)
    .where(and(eq(schema.discounts.storeId, storeId), sql`upper(${schema.discounts.code}) = ${code.trim().toUpperCase()}`))
    .limit(1);
  if (!row || !row.active) return null;
  const now = new Date();
  if (row.startsAt && row.startsAt > now) return null;
  if (row.endsAt && row.endsAt < now) return null;
  if (row.usageLimit != null && row.usedCount >= row.usageLimit) return null;
  if (subtotalCents < row.minSubtotalCents) return null;
  const discountCents = discountEvaluation({ kind: row.kind as "percentage" | "fixed", value: row.value }, subtotalCents);
  return { code: row.code, discountCents, discountId: row.id };
}

// Picks the cheapest applicable shipping rate for a destination and weight.
export async function pickShippingRate(
  tx: TenantTx,
  storeId: string,
  country: string,
  weightGrams: number,
  subtotalCents: number,
) {
  const rates = await tx.select().from(schema.shippingRates).where(eq(schema.shippingRates.storeId, storeId));
  const applicable = rates.filter((r) => {
    const countries = r.countryCodes as string[];
    const countryOk = countries.includes("*") || countries.includes(country.toUpperCase());
    const weightOk = weightGrams >= r.minWeightGrams && (r.maxWeightGrams == null || weightGrams <= r.maxWeightGrams);
    const subtotalOk =
      subtotalCents >= r.minSubtotalCents && (r.maxSubtotalCents == null || subtotalCents <= r.maxSubtotalCents);
    return countryOk && weightOk && subtotalOk;
  });
  applicable.sort((a, b) => a.priceCents - b.priceCents);
  return applicable[0] ?? null;
}

export function cartTotal(items: { priceCents: number; quantity: number }[]): number {
  return items.reduce((sum, i) => sum + i.priceCents * i.quantity, 0);
}

export function randomNumericCode(length = 6): string {
  let out = "";
  for (let i = 0; i < length; i++) out += randomInt(0, 10).toString();
  return out;
}
