import { cookies } from "next/headers";
import { and, eq } from "drizzle-orm";
import * as schema from "@/lib/db/schema";
import { getActiveStore, can } from "@/lib/auth";
import { findStoreBySlug } from "@/lib/tenant-lookup";
import { withStore } from "@/lib/tenant";
import { themeJsonSchema, SECTION_MAP } from "@/lib/theme/sections";

// Developer theme upload endpoint used by the noobshop-theme CLI.
// POST /api/themes/upload?store=<slug>
export async function POST(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const slug = url.searchParams.get("store") ?? "";
  const store = await findStoreBySlug(slug);
  if (!store) return json({ error: "store not found" }, 404);
  const jar = await cookies();
  const token = jar.get("noobshop_session")?.value;
  if (!token) return json({ error: "unauthorized" }, 401);
  // Session cookie must belong to the merchant; the active store check is done
  // through the same authenticated helpers the admin uses.
  const active = await getActiveStore();
  if (!active || active.store.id !== store.id || !can(active.role, "theme")) return json({ error: "forbidden" }, 403);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json({ error: "invalid JSON" }, 400);
  }
  const parsed = themeJsonSchema.safeParse(body);
  if (!parsed.success) return json({ error: "invalid theme", issues: parsed.error.issues }, 422);
  const theme = parsed.data;
  const unknown = theme.presets.home.filter((s) => !SECTION_MAP.has(s.type)).map((s) => s.type);
  if (unknown.length) return json({ error: `unknown section types: ${unknown.join(", ")}` }, 422);

  const [themeRow] = await withStore(store.id, (tx) =>
    tx
      .insert(schema.themes)
      .values({
        storeId: store.id,
        name: theme.name,
        developer: theme.developer ?? "developer",
        version: theme.version,
        status: "installed",
        colorScheme: theme.colorScheme,
        presets: theme.presets,
      })
      .returning(),
  );
  await withStore(store.id, async (tx) => {
    await tx.update(schema.themes).set({ status: "installed" }).where(eq(schema.themes.id, themeRow.id));
    const [home] = await tx
      .select()
      .from(schema.pages)
      .where(and(eq(schema.pages.kind, "home"), eq(schema.pages.storeId, store.id)))
      .limit(1);
    if (home && theme.presets.home.length > 0) {
      const sections = theme.presets.home.map((s, i) => ({
        id: `${s.type}-${i}-${Date.now()}`,
        type: s.type,
        settings: s.settings,
      }));
      await tx.update(schema.pages).set({ sections, themeId: themeRow.id, updatedAt: new Date() }).where(eq(schema.pages.id, home.id));
    }
  });
  return json({ ok: true, themeId: themeRow.id, name: themeRow.name, version: themeRow.version });
}

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json" } });
}
