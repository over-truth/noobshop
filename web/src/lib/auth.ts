import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { and, eq, gt, sql } from "drizzle-orm";
import { getDb } from "./db/client";
import * as schema from "./db/schema";
import { hashPassword, newToken, sha256, verifyPassword } from "./crypto";
import { withStore } from "./tenant";
import { withDbLock } from "./db/client";

export const SESSION_COOKIE = "noobshop_session";
export const STORE_COOKIE = "noobshop_store";
const SESSION_DAYS = 30;

export type SessionUser = typeof schema.users.$inferSelect;

export type StoreRole = "owner" | "staff" | "support";

export const ROLE_LABELS: Record<StoreRole, string> = {
  owner: "店主",
  staff: "运营",
  support: "客服",
};

// What each role may do in the admin.
const PERMISSIONS: Record<StoreRole, string[]> = {
  owner: ["*"],
  staff: ["products", "orders", "theme", "marketing", "settings:read", "shipping", "discounts", "export"],
  support: ["orders", "orders:read", "orders:note", "orders:refund", "customers"],
};

export function can(role: StoreRole, permission: string): boolean {
  const perms = PERMISSIONS[role] ?? [];
  if (perms.includes("*")) return true;
  if (perms.includes(permission)) return true;
  const [group] = permission.split(":");
  return perms.includes(group);
}

export async function registerUser(email: string, password: string, name?: string) {
  const db = await getDb();
  const existing = await db.select().from(schema.users).where(sql`lower(${schema.users.email}) = ${email.toLowerCase()}`).limit(1);
  if (existing.length > 0) throw new Error("该邮箱已注册");
  const [user] = await db
    .insert(schema.users)
    .values({ email: email.toLowerCase(), passwordHash: hashPassword(password), name })
    .returning();
  return user;
}

export async function loginUser(email: string, password: string) {
  const db = await getDb();
  const [user] = await db.select().from(schema.users).where(sql`lower(${schema.users.email}) = ${email.toLowerCase()}`).limit(1);
  if (!user || !verifyPassword(password, user.passwordHash)) throw new Error("邮箱或密码不正确");
  return user;
}

export async function createSession(userId: string): Promise<void> {
  const db = await getDb();
  const token = newToken();
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 3600 * 1000);
  await db.insert(schema.sessions).values({ userId, tokenHash: sha256(token), expiresAt });
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    expires: expiresAt,
    path: "/",
  });
}

export async function destroySession(): Promise<void> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) {
    const db = await getDb();
    await db.delete(schema.sessions).where(eq(schema.sessions.tokenHash, sha256(token)));
  }
  jar.delete(SESSION_COOKIE);
  jar.delete(STORE_COOKIE);
}

export async function getCurrentUser(): Promise<SessionUser | null> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const db = await getDb();
  const rows = await db
    .select({ user: schema.users })
    .from(schema.sessions)
    .innerJoin(schema.users, eq(schema.users.id, schema.sessions.userId))
    .where(and(eq(schema.sessions.tokenHash, sha256(token)), gt(schema.sessions.expiresAt, new Date())))
    .limit(1);
  return rows[0]?.user ?? null;
}

export async function membershipsForUser(userId: string) {
  const db = await getDb();
  return withDbLock(() =>
    db.transaction(async (tx) => {
      await tx.execute(sql`select set_config('app.user_id', ${userId}, true)`);
      return tx
        .select({ store: schema.stores, role: schema.memberships.role })
        .from(schema.memberships)
        .innerJoin(schema.stores, eq(schema.stores.id, schema.memberships.storeId))
        .where(eq(schema.memberships.userId, userId));
    }),
  );
}

export type ActiveStore = { store: typeof schema.stores.$inferSelect; role: StoreRole };

export async function getActiveStore(): Promise<ActiveStore | null> {
  const user = await getCurrentUser();
  if (!user) return null;
  const memberships = await membershipsForUser(user.id);
  if (memberships.length === 0) return null;
  const jar = await cookies();
  const wanted = jar.get(STORE_COOKIE)?.value;
  const match = memberships.find((m) => m.store.id === wanted) ?? memberships[0];
  return { store: match.store, role: match.role as StoreRole };
}

export async function requireUser(): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

export async function requireStore(permission = ""): Promise<ActiveStore & { user: SessionUser }> {
  const user = await requireUser();
  const active = await getActiveStore();
  if (!active) redirect("/login");
  if (permission && !can(active.role, permission)) redirect(`/admin?denied=${encodeURIComponent(permission)}`);
  return { ...active, user };
}

// Membership helpers (run inside the store's RLS context).
export async function setRole(storeId: string, userId: string, role: StoreRole) {
  return withStore(storeId, async (tx) => {
    await tx.update(schema.memberships).set({ role }).where(and(eq(schema.memberships.storeId, storeId), eq(schema.memberships.userId, userId)));
  });
}
