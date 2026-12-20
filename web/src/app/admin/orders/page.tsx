import Link from "next/link";
import { and, desc, eq, ilike, or, sql } from "drizzle-orm";
import * as schema from "@/lib/db/schema";
import { requireStore } from "@/lib/auth";
import { withStore } from "@/lib/tenant";
import { formatMoney } from "@/lib/utils";
import { bulkOrdersAction } from "@/app/admin/actions/orders";

const PAGE_SIZE = 20;

export default async function OrdersPage({ searchParams }: PageProps<"/admin/orders">) {
  const { store } = await requireStore("orders");
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim() : "";
  const status = typeof sp.status === "string" ? sp.status : "";
  const page = Math.max(1, Number(sp.page ?? 1));
  const data = await withStore(store.id, async (tx) => {
    const conditions = [];
    if (q) conditions.push(or(ilike(schema.orders.email, `%${q}%`), sql`cast(${schema.orders.number} as text) like ${"%" + q + "%"}`));
    if (status === "unfulfilled") conditions.push(eq(schema.orders.fulfillmentStatus, "unfulfilled"));
    if (status === "paid") conditions.push(eq(schema.orders.financialStatus, "paid"));
    if (status === "refunded") conditions.push(eq(schema.orders.financialStatus, "refunded"));
    const where = conditions.length ? and(...conditions) : undefined;
    const [count] = await tx.select({ n: sql<number>`count(*)::int` }).from(schema.orders).where(where);
    const rows = await tx.select().from(schema.orders).where(where).orderBy(desc(schema.orders.placedAt)).limit(PAGE_SIZE).offset((page - 1) * PAGE_SIZE);
    return { count: count?.n ?? 0, rows };
  });
  const pages = Math.max(1, Math.ceil(data.count / PAGE_SIZE));
  const exportHref = `/admin/orders/export?${new URLSearchParams({ q, status }).toString()}`;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">订单</h1>
        <div className="flex gap-2 text-sm">
          <Link href="/admin/orders/abandoned" className="rounded-lg border px-4 py-2">弃单</Link>
          <Link href={exportHref} className="rounded-lg border px-4 py-2">导出 CSV</Link>
        </div>
      </div>
      <form className="flex flex-wrap gap-2" action="/admin/orders">
        <input name="q" defaultValue={q} placeholder="搜索订单号或邮箱" className="w-full max-w-xs rounded-lg border px-3 py-2 text-sm" />
        <select name="status" defaultValue={status} className="rounded-lg border px-3 py-2 text-sm">
          <option value="">全部</option>
          <option value="paid">已支付</option>
          <option value="unfulfilled">未发货</option>
          <option value="refunded">已退款</option>
        </select>
        <button className="rounded-lg border px-4 py-2 text-sm">筛选</button>
      </form>
      <form action={bulkOrdersAction} className="overflow-hidden rounded-xl border bg-white">
        <div className="flex flex-wrap items-center gap-2 border-b bg-neutral-50 px-4 py-2 text-sm">
          <span className="text-xs text-neutral-500">批量操作：</span>
          <select name="op" className="rounded border px-2 py-1 text-xs">
            <option value="fulfill">标记已发货</option>
            <option value="tag">添加标签</option>
            <option value="archive">归档</option>
          </select>
          <input name="tag" placeholder="标签（可选）" className="rounded border px-2 py-1 text-xs" />
          <button className="rounded border px-3 py-1 text-xs">应用到选中订单</button>
        </div>
        <table className="w-full text-sm">
          <thead className="border-b text-left text-xs text-neutral-500">
            <tr>
              <th className="w-8 px-4 py-3" />
              <th className="px-4 py-3">订单</th>
              <th className="px-4 py-3">日期</th>
              <th className="px-4 py-3">支付</th>
              <th className="px-4 py-3">发货</th>
              <th className="px-4 py-3 text-right">金额</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {data.rows.map((o) => (
              <tr key={o.id} className="hover:bg-neutral-50">
                <td className="px-4 py-3"><input type="checkbox" name="orderIds" value={o.id} /></td>
                <td className="px-4 py-3">
                  <Link href={`/admin/orders/${o.id}`} className="font-medium hover:underline">#{o.number}</Link>
                  <p className="text-xs text-neutral-400">{o.email}</p>
                </td>
                <td className="px-4 py-3 text-neutral-500">{o.placedAt.toLocaleDateString("zh-CN")}</td>
                <td className="px-4 py-3"><Badge text={o.financialStatus} /></td>
                <td className="px-4 py-3"><Badge text={o.fulfillmentStatus} /></td>
                <td className="px-4 py-3 text-right">{formatMoney(o.totalCents, o.currency)}</td>
              </tr>
            ))}
            {data.rows.length === 0 && (
              <tr><td colSpan={6} className="px-4 py-10 text-center text-neutral-500">暂无订单</td></tr>
            )}
          </tbody>
        </table>
      </form>
      {pages > 1 && (
        <div className="flex justify-center gap-2 text-sm">
          {Array.from({ length: pages }, (_, i) => i + 1).map((p) => (
            <Link
              key={p}
              href={`/admin/orders?${new URLSearchParams({ q, status, page: String(p) }).toString()}`}
              className={`rounded border px-3 py-1 ${p === page ? "bg-neutral-900 text-white" : ""}`}
            >
              {p}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

export function Badge({ text }: { text: string }) {
  const map: Record<string, [string, string]> = {
    paid: ["已支付", "bg-green-100 text-green-800"],
    pending: ["待支付", "bg-neutral-100 text-neutral-600"],
    refunded: ["已退款", "bg-red-100 text-red-700"],
    partially_refunded: ["部分退款", "bg-amber-100 text-amber-800"],
    voided: ["已作废", "bg-neutral-200 text-neutral-600"],
    unfulfilled: ["未发货", "bg-amber-100 text-amber-800"],
    fulfilled: ["已发货", "bg-green-100 text-green-800"],
    partially_fulfilled: ["部分发货", "bg-blue-100 text-blue-800"],
  };
  const [label, cls] = map[text] ?? [text, "bg-neutral-100"];
  return <span className={`rounded-full px-2 py-0.5 text-xs ${cls}`}>{label}</span>;
}
