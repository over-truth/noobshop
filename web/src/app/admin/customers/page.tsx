import { desc, sql } from "drizzle-orm";
import * as schema from "@/lib/db/schema";
import { requireStore } from "@/lib/auth";
import { withStore } from "@/lib/tenant";
import { formatMoney } from "@/lib/utils";

export default async function CustomersPage() {
  const { store } = await requireStore("customers");
  const customers = await withStore(store.id, async (tx) => {
    return tx
      .select({
        email: schema.orders.email,
        orders: sql<number>`count(*)::int`,
        spent: sql<number>`coalesce(sum(${schema.orders.totalCents}), 0)::int`,
        lastOrder: sql<Date>`max(${schema.orders.placedAt})`,
      })
      .from(schema.orders)
      .where(sql`${schema.orders.financialStatus} = 'paid' and ${schema.orders.email} is not null`)
      .groupBy(schema.orders.email)
      .orderBy(desc(sql`max(${schema.orders.placedAt})`))
      .limit(200);
  });
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">客户</h1>
      <p className="text-sm text-neutral-500">按邮箱聚合的已支付订单客户（v1 不含客户账号体系）。</p>
      <div className="overflow-hidden rounded-xl border bg-white">
        <table className="w-full text-sm">
          <thead className="border-b bg-neutral-50 text-left text-xs text-neutral-500">
            <tr>
              <th className="px-4 py-3">邮箱</th>
              <th className="px-4 py-3">订单数</th>
              <th className="px-4 py-3">累计消费</th>
              <th className="px-4 py-3">最近下单</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {customers.map((c) => (
              <tr key={c.email}>
                <td className="px-4 py-3">{c.email}</td>
                <td className="px-4 py-3">{c.orders}</td>
                <td className="px-4 py-3">{formatMoney(c.spent, store.baseCurrency)}</td>
                <td className="px-4 py-3 text-neutral-500">{new Date(c.lastOrder).toLocaleDateString("zh-CN")}</td>
              </tr>
            ))}
            {customers.length === 0 && <tr><td colSpan={4} className="px-4 py-10 text-center text-neutral-500">还没有客户</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
