import { getActiveStore, can } from "@/lib/auth";

// Full-store data export: one JSON file with every tenant-owned record, plus
// a CSV of orders. This is the concrete delivery of the data-sovereignty
// promise: merchants can take everything and leave.
export async function GET(request: Request) {
  const active = await getActiveStore();
  if (!active || !can(active.role, "export")) {
    return new Response(JSON.stringify({ error: "unauthorized" }), { status: 401, headers: { "content-type": "application/json" } });
  }
  const { store } = active;
  const { exportStoreData } = await import("@/lib/export");
  const format = new URL(request.url).searchParams.get("format") ?? "json";
  if (format === "csv") {
    const { ordersCsv } = await import("@/app/admin/actions/orders");
    const csv = await ordersCsv(store.id);
    return new Response("\uFEFF" + csv, {
      headers: {
        "content-type": "text/csv; charset=utf-8",
        "content-disposition": `attachment; filename="${store.slug}-orders-${new Date().toISOString().slice(0, 10)}.csv"`,
      },
    });
  }
  const data = await exportStoreData(store.id);
  return new Response(JSON.stringify(data, null, 2), {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "content-disposition": `attachment; filename="${store.slug}-export-${new Date().toISOString().slice(0, 10)}.json"`,
    },
  });
}
