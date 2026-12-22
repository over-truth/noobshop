"use server";

import { revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";
import * as schema from "@/lib/db/schema";
import { requireStore } from "@/lib/auth";
import { withStore } from "@/lib/tenant";
import { OFFICIAL_THEMES } from "@/lib/theme/official";
import type { FormState } from "@/lib/action-state";

// Installs an official theme: updates the theme row and rewrites the home
// page sections from the theme preset.
export async function installOfficialThemeAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { store } = await requireStore("theme");
  const key = String(formData.get("themeKey") ?? "");
  const theme = OFFICIAL_THEMES.find((t) => t.key === key);
  if (!theme) return { error: "主题不存在" };

  await withStore(store.id, async (tx) => {
    const existing = await tx.select().from(schema.themes).where(eq(schema.themes.storeId, store.id));
    for (const row of existing) {
      await tx.update(schema.themes).set({ status: row.name === theme.name ? "installed" : "available" }).where(eq(schema.themes.id, row.id));
    }
    let installedId = existing.find((t) => t.name === theme.name)?.id;
    if (!installedId) {
      const [row] = await tx
        .insert(schema.themes)
        .values({ storeId: store.id, name: theme.name, developer: "noobshop", status: "installed", colorScheme: theme.colorScheme })
        .returning();
      installedId = row.id;
    }
    const sections = theme.home.map((s, i) => ({ id: `${key}-${s.type}-${i}`, type: s.type, settings: s.settings }));
    const [home] = await tx
      .select()
      .from(schema.pages)
      .where(and(eq(schema.pages.kind, "home"), eq(schema.pages.storeId, store.id)))
      .limit(1);
    if (home) {
      await tx.update(schema.pages).set({ sections, themeId: installedId, updatedAt: new Date() }).where(eq(schema.pages.id, home.id));
    } else {
      await tx.insert(schema.pages).values({ storeId: store.id, kind: "home", title: { en: "Home", zh: "首页" }, sections, themeId: installedId });
    }
  });
  revalidatePath("/admin/theme");
  revalidatePath("/");
  return { ok: true, message: `已切换为 ${theme.name} 主题` };
}
