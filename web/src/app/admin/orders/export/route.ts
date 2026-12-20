import { getActiveStore, can } from "@/lib/auth";
import { ordersCsv } from "@/app/admin/actions/orders";

// CSV download of all orders for the active store.
export async function GET() {
  const active = await getActiveStore();
  if (!active || !can(active.role, "export")) {
    return new Response(JSON.stringify({ error: "unauthorized" }), { status: 401, headers: { "content-type": "application/json" } });
  }
  const { store } = active;
  const csv = await ordersCsv(store.id);
  return new Response("\uFEFF" + csv, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="orders-${store.slug}-${new Date().toISOString().slice(0, 10)}.csv"`,
    },
  });
}
