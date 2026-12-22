"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import * as schema from "@/lib/db/schema";
import { requireStore } from "@/lib/auth";
import { withStore } from "@/lib/tenant";
import { productInput, discountInput, pageInput, popupInput, shippingRateInput } from "@/lib/validation";
import type { FormState } from "@/lib/action-state";

function errorState(message: string): FormState {
  return { error: message };
}

// ---------------------------------------------------------------------------
// Products
// ---------------------------------------------------------------------------

export async function saveProductAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { store } = await requireStore("products");
  const id = String(formData.get("id") ?? "");
  let payload: unknown;
  try {
    payload = JSON.parse(String(formData.get("payload") ?? "{}"));
  } catch {
    return errorState("表单数据格式错误");
  }
  const parsed = productInput.safeParse(payload);
  if (!parsed.success) return errorState(parsed.error.issues[0]?.message ?? "请检查商品信息");
  const data = parsed.data;

  try {
    await withStore(store.id, async (tx) => {
      let productId = id;
      if (productId) {
        await tx
          .update(schema.products)
          .set({
            slug: data.slug,
            status: data.status,
            title: data.title,
            description: data.description,
            seoTitle: data.seoTitle,
            seoDescription: data.seoDescription,
            options: data.options,
            media: data.media,
            updatedAt: new Date(),
          })
          .where(eq(schema.products.id, productId));
        await tx.delete(schema.productVariants).where(eq(schema.productVariants.productId, productId));
      } else {
        const [row] = await tx
          .insert(schema.products)
          .values({
            storeId: store.id,
            slug: data.slug,
            status: data.status,
            title: data.title,
            description: data.description,
            seoTitle: data.seoTitle,
            seoDescription: data.seoDescription,
            options: data.options,
            media: data.media,
          })
          .returning();
        productId = row.id;
      }
      await tx.insert(schema.productVariants).values(
        data.variants.map((v, i) => ({
          storeId: store.id,
          productId,
          title: v.title,
          sku: v.sku ?? null,
          optionValues: v.optionValues,
          priceCents: v.priceCents,
          compareAtCents: v.compareAtCents ?? null,
          weightGrams: v.weightGrams,
          inventoryQty: v.inventoryQty,
          trackInventory: v.trackInventory,
          position: i,
        })),
      );
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "";
    if (message.includes("products_store_slug_uq")) return errorState("该 Slug 已被占用");
    return errorState("保存失败：" + message.slice(0, 200));
  }
  revalidatePath("/admin/products");
  return { ok: true, message: "商品已保存" };
}

export async function deleteProductAction(formData: FormData): Promise<void> {
  const { store } = await requireStore("products");
  const id = String(formData.get("id") ?? "");
  await withStore(store.id, (tx) => tx.delete(schema.products).where(eq(schema.products.id, id)));
  revalidatePath("/admin/products");
}

export async function duplicateProductAction(formData: FormData): Promise<void> {
  const { store } = await requireStore("products");
  const id = String(formData.get("id") ?? "");
  await withStore(store.id, async (tx) => {
    const [product] = await tx.select().from(schema.products).where(eq(schema.products.id, id)).limit(1);
    if (!product) return;
    const variants = await tx.select().from(schema.productVariants).where(eq(schema.productVariants.productId, id));
    const [copy] = await tx
      .insert(schema.products)
      .values({
        storeId: store.id,
        slug: `${product.slug}-copy-${Date.now().toString(36).slice(-4)}`,
        status: "draft",
        title: product.title,
        description: product.description,
        options: product.options,
        media: product.media,
      })
      .returning();
    if (variants.length) {
      await tx.insert(schema.productVariants).values(
        variants.map((v) => ({
          storeId: store.id,
          productId: copy.id,
          title: v.title,
          sku: v.sku,
          optionValues: v.optionValues,
          priceCents: v.priceCents,
          compareAtCents: v.compareAtCents,
          weightGrams: v.weightGrams,
          inventoryQty: v.inventoryQty,
          trackInventory: v.trackInventory,
          position: v.position,
        })),
      );
    }
  });
  revalidatePath("/admin/products");
}

export async function bulkUpdateInventoryAction(formData: FormData): Promise<void> {
  const { store } = await requireStore("products");
  const variantId = String(formData.get("variantId") ?? "");
  const qty = Number(formData.get("inventoryQty") ?? 0);
  await withStore(store.id, (tx) =>
    tx.update(schema.productVariants).set({ inventoryQty: Math.max(0, Math.trunc(qty)) }).where(eq(schema.productVariants.id, variantId)),
  );
  revalidatePath("/admin/products");
}

// ---------------------------------------------------------------------------
// Discounts
// ---------------------------------------------------------------------------

export async function saveDiscountAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { store } = await requireStore("discounts");
  const parsed = discountInput.safeParse({
    code: formData.get("code"),
    kind: formData.get("kind"),
    value: formData.get("value"),
    minSubtotalCents: formData.get("minSubtotalCents") || 0,
    usageLimit: formData.get("usageLimit") || null,
    endsAt: formData.get("endsAt") ? new Date(String(formData.get("endsAt"))).toISOString() : null,
    active: formData.get("active") === "on" || formData.get("active") === "true",
  });
  if (!parsed.success) return errorState(parsed.error.issues[0]?.message ?? "请检查折扣信息");
  const d = parsed.data;
  if (d.kind === "percentage" && d.value > 100) return errorState("百分比折扣不能超过 100");
  try {
    await withStore(store.id, (tx) =>
      tx.insert(schema.discounts).values({
        storeId: store.id,
        code: d.code.toUpperCase(),
        kind: d.kind,
        value: d.value,
        minSubtotalCents: d.minSubtotalCents,
        usageLimit: d.usageLimit ?? null,
        endsAt: d.endsAt ? new Date(d.endsAt) : null,
        active: d.active,
      }),
    );
  } catch {
    return errorState("该折扣码已存在");
  }
  revalidatePath("/admin/marketing/discounts");
  return { ok: true, message: "折扣码已创建" };
}

export async function toggleDiscountAction(formData: FormData): Promise<void> {
  const { store } = await requireStore("discounts");
  const id = String(formData.get("id") ?? "");
  const active = formData.get("active") === "true";
  await withStore(store.id, (tx) => tx.update(schema.discounts).set({ active }).where(eq(schema.discounts.id, id)));
  revalidatePath("/admin/marketing/discounts");
}

export async function deleteDiscountAction(formData: FormData): Promise<void> {
  const { store } = await requireStore("discounts");
  const id = String(formData.get("id") ?? "");
  await withStore(store.id, (tx) => tx.delete(schema.discounts).where(eq(schema.discounts.id, id)));
  revalidatePath("/admin/marketing/discounts");
}

// ---------------------------------------------------------------------------
// Shipping / tax / currencies
// ---------------------------------------------------------------------------

export async function addShippingRateAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { store } = await requireStore("shipping");
  const parsed = shippingRateInput.safeParse({
    name: formData.get("name"),
    countryCodes: String(formData.get("countries") ?? "*")
      .split(",")
      .map((s) => s.trim().toUpperCase())
      .filter(Boolean),
    priceCents: Math.round(Number(formData.get("price") ?? 0) * 100),
    minWeightGrams: Number(formData.get("minWeightGrams") ?? 0),
    maxWeightGrams: formData.get("maxWeightGrams") ? Number(formData.get("maxWeightGrams")) : null,
    minSubtotalCents: Math.round(Number(formData.get("minSubtotal") ?? 0) * 100),
    maxSubtotalCents: formData.get("maxSubtotal") ? Math.round(Number(formData.get("maxSubtotal")) * 100) : null,
  });
  if (!parsed.success) return errorState(parsed.error.issues[0]?.message ?? "请检查运费设置");
  const r = parsed.data;
  await withStore(store.id, async (tx) => {
    let [profile] = await tx.select().from(schema.shippingProfiles).where(eq(schema.shippingProfiles.storeId, store.id)).limit(1);
    if (!profile) {
      [profile] = await tx.insert(schema.shippingProfiles).values({ storeId: store.id, name: "Default" }).returning();
    }
    await tx.insert(schema.shippingRates).values({
      storeId: store.id,
      profileId: profile.id,
      name: r.name,
      countryCodes: r.countryCodes,
      priceCents: r.priceCents,
      minWeightGrams: r.minWeightGrams,
      maxWeightGrams: r.maxWeightGrams ?? null,
      minSubtotalCents: r.minSubtotalCents,
      maxSubtotalCents: r.maxSubtotalCents ?? null,
    });
  });
  revalidatePath("/admin/settings/shipping");
  return { ok: true, message: "运费规则已添加" };
}

export async function deleteShippingRateAction(formData: FormData): Promise<void> {
  const { store } = await requireStore("shipping");
  const id = String(formData.get("id") ?? "");
  await withStore(store.id, (tx) => tx.delete(schema.shippingRates).where(eq(schema.shippingRates.id, id)));
  revalidatePath("/admin/settings/shipping");
}

export async function updateTaxAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { store } = await requireStore("settings");
  const included = formData.get("taxIncluded") === "on";
  const defaultRate = Math.round(Number(formData.get("defaultRate") ?? 0) * 100);
  let rates: Record<string, number> = {};
  try {
    const parsed = JSON.parse(String(formData.get("rates") ?? "{}")) as Record<string, unknown>;
    // The form collects percents ({"DE": 19}); store basis points like defaultRateBps.
    for (const [country, value] of Object.entries(parsed)) {
      const n = Number(value);
      if (Number.isFinite(n) && n >= 0) rates[country.toUpperCase()] = Math.round(n * 100);
    }
  } catch {
    return errorState("税率 JSON 格式错误");
  }
  await withStore(store.id, async (tx) => {
    const [row] = await tx.select().from(schema.taxSettings).where(eq(schema.taxSettings.storeId, store.id)).limit(1);
    if (row) {
      await tx.update(schema.taxSettings).set({ taxIncluded: included, defaultRateBps: defaultRate, rates }).where(eq(schema.taxSettings.id, row.id));
    } else {
      await tx.insert(schema.taxSettings).values({ storeId: store.id, taxIncluded: included, defaultRateBps: defaultRate, rates });
    }
  });
  revalidatePath("/admin/settings/taxes");
  return { ok: true, message: "税费设置已保存" };
}

export async function saveCurrencyRateAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { store } = await requireStore("settings");
  const currency = String(formData.get("currency") ?? "").toUpperCase().slice(0, 3);
  const rate = String(formData.get("rate") ?? "");
  if (!/^[A-Z]{3}$/.test(currency)) return errorState("币种代码应为 3 位字母");
  if (!/^\d+(\.\d+)?$/.test(rate) || Number(rate) <= 0) return errorState("汇率应为正数");
  await withStore(store.id, async (tx) => {
    await tx
      .insert(schema.currencyRates)
      .values({ storeId: store.id, currency, rate })
      .onConflictDoUpdate({ target: [schema.currencyRates.storeId, schema.currencyRates.currency], set: { rate } });
  });
  revalidatePath("/admin/settings/currencies");
  return { ok: true, message: "汇率已保存" };
}

export async function deleteCurrencyRateAction(formData: FormData): Promise<void> {
  const { store } = await requireStore("settings");
  const id = String(formData.get("id") ?? "");
  await withStore(store.id, (tx) => tx.delete(schema.currencyRates).where(eq(schema.currencyRates.id, id)));
  revalidatePath("/admin/settings/currencies");
}

// ---------------------------------------------------------------------------
// Theme pages
// ---------------------------------------------------------------------------

export async function savePageAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { store } = await requireStore("theme");
  const pageId = String(formData.get("pageId") ?? "");
  let payload: unknown;
  try {
    payload = JSON.parse(String(formData.get("payload") ?? "{}"));
  } catch {
    return errorState("数据格式错误");
  }
  const parsed = pageInput.safeParse(payload);
  if (!parsed.success) return errorState(parsed.error.issues[0]?.message ?? "请检查页面内容");
  const page = parsed.data;
  await withStore(store.id, (tx) =>
    tx
      .update(schema.pages)
      .set({ title: page.title, sections: page.sections, published: page.published, updatedAt: new Date() })
      .where(eq(schema.pages.id, pageId)),
  );
  revalidatePath("/admin/theme");
  revalidatePath("/");
  return { ok: true, message: "主题已发布" };
}

export async function createPageAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { store } = await requireStore("theme");
  const handle = String(formData.get("handle") ?? "").trim().toLowerCase();
  const title = String(formData.get("title") ?? "").trim();
  if (!/^[a-z0-9-]{1,120}$/.test(handle)) return errorState("Handle 只能包含小写字母、数字和连字符");
  if (!title) return errorState("请填写标题");
  try {
    await withStore(store.id, (tx) =>
      tx.insert(schema.pages).values({
        storeId: store.id,
        kind: "page",
        handle,
        title: { en: title, zh: title },
        sections: [{ id: crypto.randomUUID(), type: "rich-text", settings: { heading: { en: title, zh: title }, content: { en: "", zh: "" }, align: "center" } }],
      }),
    );
  } catch {
    return errorState("该 Handle 已存在");
  }
  revalidatePath("/admin/theme");
  return { ok: true, message: "页面已创建" };
}

export async function deletePageAction(formData: FormData): Promise<void> {
  const { store } = await requireStore("theme");
  const id = String(formData.get("id") ?? "");
  await withStore(store.id, (tx) => tx.delete(schema.pages).where(eq(schema.pages.id, id)));
  revalidatePath("/admin/theme");
}

// ---------------------------------------------------------------------------
// Popups
// ---------------------------------------------------------------------------

export async function savePopupAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { store } = await requireStore("marketing");
  const id = String(formData.get("id") ?? "");
  const parsed = popupInput.safeParse({
    title: { en: String(formData.get("titleEn") ?? ""), zh: String(formData.get("titleZh") ?? "") },
    body: { en: String(formData.get("bodyEn") ?? ""), zh: String(formData.get("bodyZh") ?? "") },
    ctaText: { en: String(formData.get("ctaEn") ?? ""), zh: String(formData.get("ctaZh") ?? "") },
    collectEmail: formData.get("collectEmail") === "on",
    delaySeconds: formData.get("delaySeconds") || 5,
    active: formData.get("active") === "on",
  });
  if (!parsed.success) return errorState(parsed.error.issues[0]?.message ?? "请检查弹窗内容");
  const p = parsed.data;
  await withStore(store.id, async (tx) => {
    if (id) {
      await tx
        .update(schema.popups)
        .set({ title: p.title, body: p.body, ctaText: p.ctaText, collectEmail: p.collectEmail, delaySeconds: p.delaySeconds, active: p.active })
        .where(eq(schema.popups.id, id));
    } else {
      await tx.insert(schema.popups).values({
        storeId: store.id,
        title: p.title,
        body: p.body,
        ctaText: p.ctaText,
        collectEmail: p.collectEmail,
        delaySeconds: p.delaySeconds,
        active: p.active,
      });
    }
  });
  revalidatePath("/admin/marketing/popups");
  return { ok: true, message: "弹窗已保存" };
}

export async function deletePopupAction(formData: FormData): Promise<void> {
  const { store } = await requireStore("marketing");
  const id = String(formData.get("id") ?? "");
  await withStore(store.id, (tx) => tx.delete(schema.popups).where(eq(schema.popups.id, id)));
  revalidatePath("/admin/marketing/popups");
}
