"use server";

import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import * as schema from "@/lib/db/schema";
import { getDb } from "@/lib/db/client";
import { requireStore } from "@/lib/auth";

export async function deleteStoreAction(formData: FormData): Promise<void> {
  const { store, role } = await requireStore("settings");
  if (role !== "owner") return;
  if (String(formData.get("confirm") ?? "") !== store.slug) return;
  const db = await getDb();
  await db.delete(schema.stores).where(eq(schema.stores.id, store.id));
  redirect("/login");
}
