import { getActiveStore, can } from "@/lib/auth";

// Imports a noobshop-export/v1 bundle (see the data export page).
// POST /admin/settings/import  body: { bundle, mode }
export async function POST(request: Request) {
  const active = await getActiveStore();
  if (!active || !can(active.role, "export")) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  let body: { bundle?: Record<string, unknown>; mode?: "merge" | "replace" };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "invalid JSON" }, { status: 400 });
  }
  if (!body.bundle) return Response.json({ error: "missing bundle" }, { status: 400 });
  const { importStoreData } = await import("@/lib/import");
  try {
    const result = await importStoreData(active.store.id, body.bundle, body.mode === "replace" ? "replace" : "merge");
    return Response.json({ ok: true, ...result });
  } catch (err) {
    return Response.json({ error: err instanceof Error ? err.message : "import failed" }, { status: 400 });
  }
}
