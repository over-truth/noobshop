import { requireStore } from "@/lib/auth";
import { withStore } from "@/lib/tenant";
import * as schema from "@/lib/db/schema";
import { formatMoney } from "@/lib/utils";
import { deleteShippingRateAction } from "@/app/admin/actions/catalog";
import { ShippingRateForm } from "@/lib/admin/shipping-form";

export default async function ShippingPage() {
  const { store } = await requireStore("shipping");
  const rates = await withStore(store.id, (tx) => tx.select().from(schema.shippingRates).orderBy(schema.shippingRates.priceCents));
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">运费</h1>
      <p className="text-sm text-neutral-500">结账时按国家、重量与订单金额匹配最便宜的一条适用规则；未匹配到则不收运费。</p>
      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="overflow-hidden rounded-xl border bg-white">
          <table className="w-full text-sm">
            <thead className="border-b bg-neutral-50 text-left text-xs text-neutral-500">
              <tr>
                <th className="px-4 py-3">名称</th>
                <th className="px-4 py-3">国家</th>
                <th className="px-4 py-3">条件</th>
                <th className="px-4 py-3">运费</th>
                <th />
              </tr>
            </thead>
            <tbody className="divide-y">
              {rates.map((r) => (
                <tr key={r.id}>
                  <td className="px-4 py-3">{r.name}</td>
                  <td className="px-4 py-3 font-mono text-xs">{(r.countryCodes as string[]).join(", ")}</td>
                  <td className="px-4 py-3 text-xs text-neutral-500">
                    {r.minWeightGrams > 0 || r.maxWeightGrams ? `重量 ${r.minWeightGrams}-${r.maxWeightGrams ?? "∞"}g` : ""}
                    {r.minSubtotalCents > 0 || r.maxSubtotalCents ? ` 金额 ${formatMoney(r.minSubtotalCents, store.baseCurrency)}-${r.maxSubtotalCents ? formatMoney(r.maxSubtotalCents, store.baseCurrency) : "∞"}` : ""}
                  </td>
                  <td className="px-4 py-3">{r.priceCents === 0 ? "免运费" : formatMoney(r.priceCents, store.baseCurrency)}</td>
                  <td className="px-4 py-3 text-right">
                    <form action={deleteShippingRateAction}><input type="hidden" name="id" value={r.id} /><button className="text-xs text-red-600 underline">删除</button></form>
                  </td>
                </tr>
              ))}
              {rates.length === 0 && <tr><td colSpan={5} className="px-4 py-10 text-center text-neutral-500">还没有运费规则</td></tr>}
            </tbody>
          </table>
        </div>
        <ShippingRateForm />
      </div>
    </div>
  );
}
