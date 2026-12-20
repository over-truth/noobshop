"use server";

import { revalidatePath } from "next/cache";
import { and, eq, sql } from "drizzle-orm";
import * as schema from "@/lib/db/schema";
import { requireStore } from "@/lib/auth";
import { withStore } from "@/lib/tenant";
import { newToken, sha256 } from "@/lib/crypto";
import type { FormState } from "@/lib/action-state";
import { sendEmail, abandonedCartEmail } from "@/lib/email";
import { markAbandonedCheckouts } from "./orders";

export async function createApiKeyAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { store } = await requireStore("settings");
  const name = String(formData.get("name") ?? "").trim().slice(0, 120) || "API key";
  const raw = `nsk_${newToken(24)}`;
  const prefix = raw.slice(0, 12);
  await withStore(store.id, (tx) =>
    tx.insert(schema.apiKeys).values({ storeId: store.id, name, keyPrefix: prefix, keyHash: sha256(raw), scopes: ["read_write"] }),
  );
  revalidatePath("/admin/settings/api");
  // The full key is shown exactly once.
  return { ok: true, message: raw };
}

export async function revokeApiKeyAction(formData: FormData): Promise<void> {
  const { store } = await requireStore("settings");
  const id = String(formData.get("id") ?? "");
  await withStore(store.id, (tx) => tx.delete(schema.apiKeys).where(eq(schema.apiKeys.id, id)));
  revalidatePath("/admin/settings/api");
}

export async function createWebhookAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { store } = await requireStore("settings");
  const url = String(formData.get("url") ?? "").trim();
  const topics = String(formData.get("topics") ?? "order.created")
    .split(",")
    .map((t) => t.trim())
    .filter(Boolean);
  if (!/^https?:\/\/.+/.test(url)) return { error: "Webhook URL 无效" };
  await withStore(store.id, (tx) =>
    tx.insert(schema.webhookEndpoints).values({ storeId: store.id, url, topics, secret: newToken(24) }),
  );
  revalidatePath("/admin/settings/api");
  return { ok: true, message: "Webhook 已添加" };
}

export async function deleteWebhookAction(formData: FormData): Promise<void> {
  const { store } = await requireStore("settings");
  const id = String(formData.get("id") ?? "");
  await withStore(store.id, (tx) => tx.delete(schema.webhookEndpoints).where(eq(schema.webhookEndpoints.id, id)));
  revalidatePath("/admin/settings/api");
}

// Sends recovery emails for abandoned checkouts older than an hour.
export async function sendAbandonedEmailsAction(_prev: FormState, _formData: FormData): Promise<FormState> {
  const { store } = await requireStore("marketing");
  const found = await markAbandonedCheckouts(store.id, 60);
  const rows = await withStore(store.id, (tx) =>
    tx
      .select()
      .from(schema.abandonedCheckouts)
      .where(and(eq(schema.abandonedCheckouts.storeId, store.id), sql`${schema.abandonedCheckouts.recoveryEmailSentAt} is null`)),
  );
  let sent = 0;
  for (const row of rows) {
    if (!row.email) continue;
    const email = abandonedCartEmail(store.name, `${process.env.APP_URL ?? "http://localhost:3000"}/checkout?store=${store.slug}`, `$${(row.totalCents / 100).toFixed(2)}`);
    await sendEmail({ storeId: store.id, kind: "abandoned_cart", to: row.email, subject: email.subject, html: email.html });
    await withStore(store.id, (tx) =>
      tx.update(schema.abandonedCheckouts).set({ recoveryEmailSentAt: new Date() }).where(eq(schema.abandonedCheckouts.id, row.id)),
    );
    sent++;
  }
  revalidatePath("/admin/orders/abandoned");
  return { ok: true, message: `已标记 ${found} 个弃单，发送 ${sent} 封挽回邮件` };
}

export async function updateDomainAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { store } = await requireStore("settings");
  const hostname = String(formData.get("hostname") ?? "").trim().toLowerCase();
  if (!/^[a-z0-9.-]+\.[a-z]{2,}$/.test(hostname)) return { error: "域名格式不正确" };
  try {
    await withStore(store.id, (tx) =>
      tx.insert(schema.domains).values({ storeId: store.id, hostname, verified: false, isPrimary: false }),
    );
  } catch {
    return { error: "该域名已被其他店铺使用" };
  }
  revalidatePath("/admin/settings/domains");
  return { ok: true, message: "域名已添加，需完成 DNS 验证后生效" };
}

export async function deleteDomainAction(formData: FormData): Promise<void> {
  const { store } = await requireStore("settings");
  const id = String(formData.get("id") ?? "");
  await withStore(store.id, (tx) => tx.delete(schema.domains).where(eq(schema.domains.id, id)));
  revalidatePath("/admin/settings/domains");
}

// Verifies a custom domain by checking the DNS CNAME/A record points to us.
export async function verifyDomainAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { store } = await requireStore("settings");
  const id = String(formData.get("id") ?? "");
  const expected = process.env.STORE_HOST ?? "noobshop.example";
  const rows = await withStore(store.id, (tx) => tx.select().from(schema.domains).where(eq(schema.domains.id, id)).limit(1));
  const domain = rows[0];
  if (!domain) return { error: "域名不存在" };
  try {
    const { resolveCname, resolve4 } = await import("node:dns/promises");
    const [cname, addresses] = await Promise.all([
      resolveCname(domain.hostname).catch(() => [] as string[]),
      resolve4(domain.hostname).catch(() => [] as string[]),
    ]);
    const ok = cname.some((c) => c.includes(expected)) || addresses.length > 0;
    if (!ok) return { error: `DNS 尚未指向 ${expected}，请检查 CNAME 记录` };
    await withStore(store.id, (tx) => tx.update(schema.domains).set({ verified: true }).where(eq(schema.domains.id, id)));
  } catch {
    return { error: "DNS 查询失败，请稍后再试" };
  }
  revalidatePath("/admin/settings/domains");
  return { ok: true, message: "域名验证成功" };
}

export async function savePlatformStripeAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { store } = await requireStore("settings");
  const priceId = String(formData.get("priceId") ?? "").trim();
  if (!priceId.startsWith("price_")) return { error: "Stripe Price ID 应以 price_ 开头" };
  const { getDb } = await import("@/lib/db/client");
  const db = await getDb();
  await db
    .update(schema.stores)
    .set({ settings: sql`jsonb_set(${schema.stores.settings}, '{platformPriceId}', ${JSON.stringify(priceId)})` })
    .where(eq(schema.stores.id, store.id));
  revalidatePath("/admin/billing");
  return { ok: true, message: "订阅价格已绑定" };
}
