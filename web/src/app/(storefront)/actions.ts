"use server";

import { cookies } from "next/headers";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";
import * as schema from "@/lib/db/schema";
import { findStoreByHostname, findStoreBySlug } from "@/lib/tenant-lookup";
import { withStore } from "@/lib/tenant";

// Action results are serializable and rendered by useActionState on the client.
type ActionResult = { ok?: boolean; error?: string; message?: string };

const CART_COOKIE = "noobshop_cart";

function fail(error: string): ActionResult {
  return { error };
}

// Storefront actions run for anonymous shoppers: resolve the store from the
// request host (custom domain or <slug>.suffix) instead of a merchant session.
async function resolveShop(slug?: string) {
  const h = await headers();
  const host = (h.get("host") ?? "").split(":")[0];
  const byHost = await findStoreByHostname(host);
  if (byHost) return byHost;
  return (await findStoreBySlug(slug ?? "demo")) ?? null;
}

export async function addToCartAction(formData: FormData): Promise<ActionResult> {
  const variantId = String(formData.get("variantId") ?? "");
  const quantity = Math.max(1, Math.min(99, Number(formData.get("quantity") ?? 1)));
  const store = await resolveShop(String(formData.get("store") ?? ""));
  if (!store) return fail("Store not found");

  return withStore(store.id, async (tx) => {
    const [variant] = await tx
      .select()
      .from(schema.productVariants)
      .where(and(eq(schema.productVariants.id, variantId), eq(schema.productVariants.storeId, store.id)))
      .limit(1);
    if (!variant) return fail("Variant not found");
    if (variant.trackInventory && variant.inventoryQty < quantity) return fail("Not enough stock");

    const jar = await cookies();
    const token = jar.get(CART_COOKIE)?.value;
    let cart = token ? (await tx.select().from(schema.carts).where(and(eq(schema.carts.token, token), eq(schema.carts.storeId, store.id))).limit(1))[0] : undefined;
    if (!cart) {
      const newToken = crypto.randomUUID().replaceAll("-", "");
      [cart] = await tx.insert(schema.carts).values({ storeId: store.id, token: newToken, items: [] }).returning();
      jar.set(CART_COOKIE, newToken, { httpOnly: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 30 });
    }

    const items = [...((cart.items as { variantId: string; quantity: number; priceCents: number; title: string }[]) ?? [])];
    const [product] = await tx
      .select()
      .from(schema.products)
      .where(and(eq(schema.products.id, variant.productId), eq(schema.products.storeId, store.id)))
      .limit(1);
    const existing = items.find((i) => i.variantId === variantId);
    const title = `${(product?.title as Record<string, string>)?.en ?? "Product"}${variant.title !== "Default" ? ` - ${variant.title}` : ""}`;
    if (existing) existing.quantity = Math.min(99, existing.quantity + quantity);
    else items.push({ variantId, quantity, priceCents: variant.priceCents, title });
    await tx.update(schema.carts).set({ items, updatedAt: new Date() }).where(eq(schema.carts.id, cart.id));
    return { ok: true, message: "Added to cart" };
  });
}

export async function subscribeAction(formData: FormData): Promise<ActionResult> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  if (!email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return fail("Please enter a valid email");
  const store = await resolveShop(String(formData.get("store") ?? ""));
  if (!store) return fail("Store not found");
  return withStore(store.id, async (tx) => {
    await tx
      .insert(schema.emailSubscribers)
      .values({ storeId: store.id, email, source: String(formData.get("source") ?? "footer") })
      .onConflictDoNothing();
    return { ok: true, message: "Subscribed" };
  });
}

export async function applyDiscountAction(formData: FormData): Promise<ActionResult> {
  const code = String(formData.get("code") ?? "").trim().toUpperCase();
  const store = await resolveShop(String(formData.get("store") ?? ""));
  if (!store) return fail("Store not found");
  const jar = await cookies();
  const token = jar.get(CART_COOKIE)?.value;
  if (!token) return fail("Your cart is empty");
  return withStore(store.id, async (tx) => {
    const [cart] = await tx.select().from(schema.carts).where(and(eq(schema.carts.token, token), eq(schema.carts.storeId, store.id))).limit(1);
    if (!cart) return fail("Your cart is empty");
    await tx.update(schema.carts).set({ discountCode: code || null }).where(eq(schema.carts.id, cart.id));
    return { ok: true, message: code ? `Discount ${code} applied` : "Discount removed" };
  });
}

export async function removeFromCartAction(formData: FormData): Promise<ActionResult> {
  const variantId = String(formData.get("variantId") ?? "");
  const store = await resolveShop(String(formData.get("store") ?? ""));
  if (!store) return fail("Store not found");
  const jar = await cookies();
  const token = jar.get(CART_COOKIE)?.value;
  if (!token) return fail("Your cart is empty");
  const result = await withStore(store.id, async (tx) => {
    const [cart] = await tx.select().from(schema.carts).where(and(eq(schema.carts.token, token), eq(schema.carts.storeId, store.id))).limit(1);
    if (!cart) return fail("Your cart is empty");
    const items = ((cart.items as { variantId: string }[]) ?? []).filter((i) => i.variantId !== variantId);
    await tx.update(schema.carts).set({ items, updatedAt: new Date() }).where(eq(schema.carts.id, cart.id));
    return { ok: true };
  });
  // Revalidation must run outside the database transaction: it re-renders the
  // page, which reads the database again and would wait on the same lock.
  revalidatePath("/cart");
  return result;
}
