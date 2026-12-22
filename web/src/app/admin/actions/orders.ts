"use server";

import { revalidatePath } from "next/cache";
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import * as schema from "@/lib/db/schema";
import { rawQuery } from "@/lib/db/client";
import type { Db } from "@/lib/db/client";
import { requireStore } from "@/lib/auth";
import { withStore } from "@/lib/tenant";
import { refundViaStripe } from "@/lib/payments";
import { deliverWebhooksBestEffort } from "@/lib/webhook-dispatch";
import type { FormState } from "@/lib/action-state";

function errorState(message: string): FormState {
  return { error: message };
}

export async function fulfillOrderAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { store } = await requireStore("orders");
  const orderId = String(formData.get("orderId") ?? "");
  const trackingCompany = String(formData.get("trackingCompany") ?? "").trim();
  const trackingNumber = String(formData.get("trackingNumber") ?? "").trim();
  const trackingUrl = String(formData.get("trackingUrl") ?? "").trim();
  if (!trackingNumber) return errorState("请填写物流单号");
  const result = await withStore(store.id, async (tx) => {
    const [order] = await tx.select().from(schema.orders).where(eq(schema.orders.id, orderId)).limit(1);
    if (!order) return { error: "订单不存在" };
    await tx.insert(schema.fulfillments).values({
      storeId: store.id,
      orderId,
      trackingCompany: trackingCompany || null,
      trackingNumber,
      trackingUrl: trackingUrl || null,
    });
    await tx.update(schema.orders).set({ fulfillmentStatus: "fulfilled", updatedAt: new Date() }).where(eq(schema.orders.id, orderId));
    return { ok: true, number: order.number, email: order.email };
  });
  if (result.ok && result.number) {
    // Side effects outside the transaction (single-connection embedded DB).
    if (result.email) {
      const { sendEmail, shippingConfirmationEmail } = await import("@/lib/email");
      const email = shippingConfirmationEmail(store.name, result.number, { company: trackingCompany, number: trackingNumber, url: trackingUrl });
      await sendEmail({ storeId: store.id, kind: "shipping_confirmation", to: result.email, subject: email.subject, html: email.html });
    }
    await deliverWebhooksBestEffort(store.id, "order.fulfilled", { orderId, trackingNumber });
  }
  revalidatePath(`/admin/orders/${orderId}`);
  if (result.error) return errorState(result.error);
  return { ok: true, message: "已标记发货" };
}

export async function refundOrderAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { store } = await requireStore("orders:refund");
  const orderId = String(formData.get("orderId") ?? "");
  const amountInput = Number(formData.get("amount") ?? 0);
  const reason = String(formData.get("reason") ?? "").trim();
  const outcome = await withStore(store.id, async (tx) => {
    const [order] = await tx.select().from(schema.orders).where(eq(schema.orders.id, orderId)).limit(1);
    if (!order) return { error: "订单不存在" };
    const amountCents = amountInput > 0 ? Math.round(amountInput * 100) : order.totalCents;
    if (amountCents <= 0 || amountCents > order.totalCents) return { error: "退款金额无效" };
    return { order, amountCents };
  });
  if ("error" in outcome && outcome.error) return errorState(outcome.error);
  if (!("order" in outcome) || !outcome.order) return errorState("订单不存在");
  const { order, amountCents } = outcome;
  const refund = await refundViaStripe(store, order.stripePaymentIntentId, amountCents);
  if ("error" in refund) return errorState(`Stripe 退款失败：${refund.error}`);
  await withStore(store.id, async (tx) => {
    await tx.insert(schema.refunds).values({ storeId: store.id, orderId, amountCents, reason: reason || null, stripeRefundId: refund.stripeRefundId });
    const refunded = await rawQuery<{ total: number | string }>(tx as unknown as Db, sql`select coalesce(sum(amount_cents),0) as total from refunds where order_id = ${orderId}`);
    const totalRefunded = Number(refunded[0]?.total ?? 0);
    const status = totalRefunded >= order.totalCents ? "refunded" : "partially_refunded";
    await tx.update(schema.orders).set({ financialStatus: status }).where(eq(schema.orders.id, orderId));
  });
  await deliverWebhooksBestEffort(store.id, "order.refunded", { orderId, amountCents });
  revalidatePath(`/admin/orders/${orderId}`);
  return { ok: true, message: "退款已处理" };
}

export async function cancelOrderAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { store } = await requireStore("orders");
  const orderId = String(formData.get("orderId") ?? "");
  await withStore(store.id, (tx) =>
    tx.update(schema.orders).set({ financialStatus: "voided", updatedAt: new Date() }).where(eq(schema.orders.id, orderId)),
  );
  revalidatePath(`/admin/orders/${orderId}`);
  return { ok: true, message: "订单已作废" };
}

export async function saveOrderNoteAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { store } = await requireStore("orders:note");
  const orderId = String(formData.get("orderId") ?? "");
  const note = String(formData.get("note") ?? "").slice(0, 5000);
  await withStore(store.id, (tx) => tx.update(schema.orders).set({ note }).where(eq(schema.orders.id, orderId)));
  revalidatePath(`/admin/orders/${orderId}`);
  return { ok: true, message: "备注已保存" };
}

export async function saveOrderTagsAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { store } = await requireStore("orders");
  const orderId = String(formData.get("orderId") ?? "");
  const tags = String(formData.get("tags") ?? "")
    .split(",")
    .map((t) => t.trim())
    .filter(Boolean)
    .slice(0, 20);
  await withStore(store.id, (tx) => tx.update(schema.orders).set({ tags }).where(eq(schema.orders.id, orderId)));
  revalidatePath(`/admin/orders/${orderId}`);
  return { ok: true, message: "标签已保存" };
}

// Bulk operations across selected orders.
export async function bulkOrdersAction(formData: FormData): Promise<void> {
  const { store } = await requireStore("orders");
  const op = String(formData.get("op") ?? "");
  const ids = formData.getAll("orderIds").map(String).filter(Boolean);
  if (ids.length === 0) return;
  await withStore(store.id, async (tx) => {
    if (op === "fulfill") {
      await tx.update(schema.orders).set({ fulfillmentStatus: "fulfilled" }).where(and(inArray(schema.orders.id, ids), eq(schema.orders.storeId, store.id)));
    } else if (op === "tag") {
      const tag = String(formData.get("tag") ?? "").trim();
      if (!tag) return;
      for (const id of ids) {
        const [row] = await tx
          .select()
          .from(schema.orders)
          .where(and(eq(schema.orders.id, id), eq(schema.orders.storeId, store.id)))
          .limit(1);
        const tags = Array.from(new Set([...((row?.tags as string[]) ?? []), tag]));
        await tx.update(schema.orders).set({ tags }).where(and(eq(schema.orders.id, id), eq(schema.orders.storeId, store.id)));
      }
    } else if (op === "archive") {
      await tx.update(schema.orders).set({ tags: ["archived"] }).where(and(inArray(schema.orders.id, ids), eq(schema.orders.storeId, store.id)));
    }
  });
  revalidatePath("/admin/orders");
}

// CSV export of orders (also served by /admin/orders/export).
export async function ordersCsv(storeId: string): Promise<string> {
  const rows = await withStore(storeId, async (tx) => {
    const orders = await tx
      .select()
      .from(schema.orders)
      .where(eq(schema.orders.storeId, storeId))
      .orderBy(desc(schema.orders.placedAt));
    return orders;
  });
  const header = ["number", "email", "currency", "total", "financial_status", "fulfillment_status", "placed_at", "tags"];
  const lines = rows.map((o) =>
    [o.number, o.email ?? "", o.currency, (o.totalCents / 100).toFixed(2), o.financialStatus, o.fulfillmentStatus, o.placedAt.toISOString(), ((o.tags as string[]) ?? []).join("|")]
      .map((v) => `"${String(v).replaceAll('"', '""')}"`)
      .join(","),
  );
  return [header.join(","), ...lines].join("\n");
}

// Marks stale open checkouts as abandoned so recovery emails can go out.
export async function markAbandonedCheckouts(storeId: string, olderThanMinutes = 60): Promise<number> {
  return withStore(storeId, async (tx) => {
    const cutoff = new Date(Date.now() - olderThanMinutes * 60_000);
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
}
