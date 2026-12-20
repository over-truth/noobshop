import { eq } from "drizzle-orm";
import { requireStore } from "@/lib/auth";
import { withStore } from "@/lib/tenant";
import * as schema from "@/lib/db/schema";
import { deleteCurrencyRateAction } from "@/app/admin/actions/catalog";
import { CurrencyForm } from "@/lib/admin/currency-form";

export default async function CurrenciesPage() {
  const { store } = await requireStore("settings");
  const rows = await withStore(store.id, (tx) => tx.select().from(schema.currencyRates).where(eq(schema.currencyRates.storeId, store.id)));
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">币种与汇率</h1>
      <p className="text-sm text-neutral-500">
        商品以 {store.baseCurrency} 定价结算；下表汇率用于店面按访客选择的币种展示价格（仅展示，实际扣款仍为 {store.baseCurrency}）。
      </p>
      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="overflow-hidden rounded-xl border bg-white">
          <table className="w-full text-sm">
            <thead className="border-b bg-neutral-50 text-left text-xs text-neutral-500">
              <tr><th className="px-4 py-3">币种</th><th className="px-4 py-3">1 {store.baseCurrency} =</th><th /></tr>
            </thead>
            <tbody className="divide-y">
              {rows.map((r) => (
                <tr key={r.id}>
                  <td className="px-4 py-3 font-mono">{r.currency}</td>
                  <td className="px-4 py-3">{Number(r.rate)}</td>
                  <td className="px-4 py-3 text-right">
                    <form action={deleteCurrencyRateAction}><input type="hidden" name="id" value={r.id} /><button className="text-xs text-red-600 underline">删除</button></form>
                  </td>
                </tr>
              ))}
              {rows.length === 0 && <tr><td colSpan={3} className="px-4 py-10 text-center text-neutral-500">还没有汇率</td></tr>}
            </tbody>
          </table>
        </div>
        <CurrencyForm />
      </div>
    </div>
  );
}
