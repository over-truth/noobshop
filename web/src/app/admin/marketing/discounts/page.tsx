import { desc } from "drizzle-orm";
import * as schema from "@/lib/db/schema";
import { requireStore } from "@/lib/auth";
import { withStore } from "@/lib/tenant";
import { formatMoney } from "@/lib/utils";
import { deleteDiscountAction, toggleDiscountAction } from "@/app/admin/actions/catalog";
import { DiscountForm } from "@/lib/admin/discount-form";
import { MarketingTabs } from "@/lib/admin/marketing-tabs";

export default async function DiscountsPage() {
  const { store } = await requireStore("discounts");
  const rows = await withStore(store.id, (tx) => tx.select().from(schema.discounts).orderBy(desc(schema.discounts.createdAt)));
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">营销</h1>
      <MarketingTabs current="discounts" />
      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="overflow-hidden rounded-xl border bg-white">
          <table className="w-full text-sm">
            <thead className="border-b bg-neutral-50 text-left text-xs text-neutral-500">
              <tr>
                <th className="px-4 py-3">折扣码</th>
                <th className="px-4 py-3">优惠</th>
                <th className="px-4 py-3">使用</th>
                <th className="px-4 py-3">状态</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y">
              {rows.map((d) => (
                <tr key={d.id}>
                  <td className="px-4 py-3 font-mono">{d.code}</td>
                  <td className="px-4 py-3">{d.kind === "percentage" ? `${d.value}%` : formatMoney(d.value, store.baseCurrency)}{d.minSubtotalCents > 0 && <span className="text-xs text-neutral-400"> · 满 {formatMoney(d.minSubtotalCents, store.baseCurrency)}</span>}</td>
                  <td className="px-4 py-3">{d.usedCount}{d.usageLimit ? ` / ${d.usageLimit}` : ""}</td>
                  <td className="px-4 py-3">
                    <form action={toggleDiscountAction}>
                      <input type="hidden" name="id" value={d.id} />
                      <input type="hidden" name="active" value={String(!d.active)} />
                      <button className={`rounded-full px-2 py-0.5 text-xs ${d.active ? "bg-green-100 text-green-800" : "bg-neutral-100 text-neutral-500"}`}>
                        {d.active ? "启用中" : "已停用"}
                      </button>
                    </form>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <form action={deleteDiscountAction}><input type="hidden" name="id" value={d.id} /><button className="text-xs text-red-600 underline">删除</button></form>
                  </td>
                </tr>
              ))}
              {rows.length === 0 && <tr><td colSpan={5} className="px-4 py-10 text-center text-neutral-500">还没有折扣码</td></tr>}
            </tbody>
          </table>
        </div>
        <DiscountForm />
      </div>
    </div>
  );
}
