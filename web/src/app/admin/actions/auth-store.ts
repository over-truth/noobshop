"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { and, eq } from "drizzle-orm";
import * as schema from "@/lib/db/schema";
import { getDb } from "@/lib/db/client";
import {
  STORE_COOKIE,
  createSession,
  destroySession,
  getActiveStore,
  loginUser,
  registerUser,
  requestPasswordReset,
  resetPasswordWithToken,
  requireStore,
} from "@/lib/auth";
import { withStore } from "@/lib/tenant";
import { seedNewStore } from "@/lib/seed";
import { findStoreById } from "@/lib/tenant-lookup";
import { loginSchema, registerSchema } from "@/lib/validation";
import { slugify } from "@/lib/utils";

import type { FormState } from "@/lib/action-state";

function errorState(message: string): FormState {
  return { error: message };
}

export async function registerAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = registerSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
    name: formData.get("name") || undefined,
    storeName: formData.get("storeName"),
  });
  if (!parsed.success) return errorState(parsed.error.issues[0]?.message ?? "请检查输入");
  try {
    const user = await registerUser(parsed.data.email, parsed.data.password, parsed.data.name);
    const db = await getDb();
    let slug = slugify(parsed.data.storeName) || "store";
    for (let i = 0; ; i++) {
      const candidate = i === 0 ? slug : `${slug}-${i + 1}`;
      const exists = await db.select().from(schema.stores).where(eq(schema.stores.slug, candidate)).limit(1);
      if (exists.length === 0) {
        slug = candidate;
        break;
      }
    }
    const [store] = await db
      .insert(schema.stores)
      .values({
        name: parsed.data.storeName,
        slug,
        contactEmail: parsed.data.email,
        trialEndsAt: new Date(Date.now() + 14 * 24 * 3600 * 1000),
      })
      .returning();
    await withStore(store.id, (tx) => tx.insert(schema.memberships).values({ storeId: store.id, userId: user.id, role: "owner" }));
    await createSession(user.id);
    const jar = await cookies();
    jar.set(STORE_COOKIE, store.id, { httpOnly: true, sameSite: "lax", path: "/" });
    await seedNewStore(store.id);
  } catch (err) {
    return errorState(err instanceof Error ? err.message : "注册失败");
  }
  redirect("/admin");
}

export async function loginAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = loginSchema.safeParse({ email: formData.get("email"), password: formData.get("password") });
  if (!parsed.success) return errorState("请输入邮箱和密码");
  try {
    const user = await loginUser(parsed.data.email, parsed.data.password);
    await createSession(user.id);
  } catch (err) {
    return errorState(err instanceof Error ? err.message : "登录失败");
  }
  redirect("/admin");
}

export async function forgotPasswordAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const email = String(formData.get("email") ?? "");
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return errorState("邮箱格式不正确");
  await requestPasswordReset(email);
  // Same message either way so the form cannot be used to probe accounts.
  return { ok: true, message: "如果该邮箱已注册，您将收到一封密码重置邮件，请检查收件箱。" };
}

export async function resetPasswordAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const token = String(formData.get("token") ?? "");
  const password = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirm") ?? "");
  if (password !== confirm) return errorState("两次输入的密码不一致");
  try {
    await resetPasswordWithToken(token, password);
  } catch (err) {
    return errorState(err instanceof Error ? err.message : "重置失败");
  }
  redirect("/login");
}

export async function logoutAction(): Promise<void> {
  await destroySession();
  redirect("/admin/login");
}

export async function switchStoreAction(formData: FormData): Promise<void> {
  const storeId = String(formData.get("storeId") ?? "");
  const jar = await cookies();
  jar.set(STORE_COOKIE, storeId, { httpOnly: true, sameSite: "lax", path: "/" });
  redirect("/admin");
}

// Provisions a fresh store: official theme, starter pages, shipping, tax.
// ---------------------------------------------------------------------------
// Store settings
// ---------------------------------------------------------------------------

export async function updateStoreAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { store } = await requireStore("settings");
  const db = await getDb();
  await db
    .update(schema.stores)
    .set({
      name: String(formData.get("name") ?? store.name).slice(0, 120),
      description: String(formData.get("description") ?? "") || null,
      contactEmail: String(formData.get("contactEmail") ?? "") || null,
      baseCurrency: String(formData.get("baseCurrency") ?? "USD").toUpperCase().slice(0, 3),
      locale: String(formData.get("locale") ?? "en"),
      country: String(formData.get("country") ?? "US").toUpperCase().slice(0, 2),
      updatedAt: new Date(),
    })
    .where(eq(schema.stores.id, store.id));
  revalidatePath("/admin/settings");
  revalidatePath("/admin", "layout");
  return { ok: true, message: "已保存" };
}

export async function updateStripeKeysAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { store } = await requireStore("settings");
  const { encryptSecret } = await import("@/lib/crypto");
  const secret = String(formData.get("secretKey") ?? "").trim();
  const publishable = String(formData.get("publishableKey") ?? "").trim();
  const webhook = String(formData.get("webhookSecret") ?? "").trim();
  if (!secret.startsWith("sk_")) return errorState("Secret key 应以 sk_ 开头");
  if (!publishable.startsWith("pk_")) return errorState("Publishable key 应以 pk_ 开头");
  const db = await getDb();
  await db
    .update(schema.stores)
    .set({
      stripeSecretKeyEnc: encryptSecret(secret),
      stripePublishableKey: publishable,
      stripeWebhookSecretEnc: webhook ? encryptSecret(webhook) : null,
      stripeMode: secret.includes("_live_") ? "live" : "test",
      updatedAt: new Date(),
    })
    .where(eq(schema.stores.id, store.id));
  revalidatePath("/admin/settings");
  return { ok: true, message: "Stripe 密钥已保存（加密存储）" };
}

export async function disconnectStripeAction(): Promise<void> {
  const { store } = await requireStore("settings");
  const db = await getDb();
  await db
    .update(schema.stores)
    .set({ stripeSecretKeyEnc: null, stripePublishableKey: null, stripeWebhookSecretEnc: null })
    .where(eq(schema.stores.id, store.id));
  revalidatePath("/admin/settings");
}

export async function updatePlanAction(formData: FormData): Promise<void> {
  const { store } = await requireStore("settings");
  const plan = String(formData.get("plan") ?? "starter");
  if (!["starter", "growth", "scale"].includes(plan)) return;
  const db = await getDb();
  await db.update(schema.stores).set({ plan }).where(eq(schema.stores.id, store.id));
  revalidatePath("/admin/billing");
}

// ---------------------------------------------------------------------------
// Staff
// ---------------------------------------------------------------------------

export async function inviteStaffAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { store } = await requireStore("settings");
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const role = String(formData.get("role") ?? "staff");
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return errorState("邮箱格式不正确");
  if (!["owner", "staff", "support"].includes(role)) return errorState("角色无效");
  const db = await getDb();
  const [user] = await db.select().from(schema.users).where(eq(schema.users.email, email)).limit(1);
  if (!user) return errorState("该用户尚未注册 noobshop，请先让对方注册账号");
  const existing = await withStore(store.id, (tx) =>
    tx.select().from(schema.memberships).where(and(eq(schema.memberships.storeId, store.id), eq(schema.memberships.userId, user.id))).limit(1),
  );
  if (existing.length > 0) return errorState("该用户已是团队成员");
  await withStore(store.id, (tx) =>
    tx.insert(schema.memberships).values({ storeId: store.id, userId: user.id, role }),
  );
  revalidatePath("/admin/settings/staff");
  return { ok: true, message: "已添加成员" };
}

export async function removeStaffAction(formData: FormData): Promise<void> {
  const { store, role } = await requireStore("settings");
  if (role !== "owner") return;
  const userId = String(formData.get("userId") ?? "");
  await withStore(store.id, (tx) =>
    tx.delete(schema.memberships).where(and(eq(schema.memberships.storeId, store.id), eq(schema.memberships.userId, userId))),
  );
  revalidatePath("/admin/settings/staff");
}

export async function changeRoleAction(formData: FormData): Promise<void> {
  const { store, role } = await requireStore("settings");
  if (role !== "owner") return;
  const userId = String(formData.get("userId") ?? "");
  const newRole = String(formData.get("role") ?? "staff");
  if (!["owner", "staff", "support"].includes(newRole)) return;
  await withStore(store.id, (tx) =>
    tx.update(schema.memberships).set({ role: newRole }).where(and(eq(schema.memberships.storeId, store.id), eq(schema.memberships.userId, userId))),
  );
  revalidatePath("/admin/settings/staff");
}
