import { desc } from "drizzle-orm";
import * as schema from "@/lib/db/schema";
import { requireStore } from "@/lib/auth";
import { withStore } from "@/lib/tenant";
import { formatMoney } from "@/lib/utils";
import { AbandonedActions } from "@/lib/admin/abandoned-actions";

export default async function AbandonedPage() {
  const { store } = await requireStore("marketing");
  const rows = await withStore(store.id, (tx) =>
    tx.select().from(schema.abandonedCheckouts).orderBy(desc(schema.abandonedCheckouts.createdAt)).limit(100),
  );
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">弃单挽回</h1>
        <AbandonedActions />
      </div>
      <p className="text-sm text-neutral-500">超过 1 小时未完成的结账会标记为弃单，可发送一封挽回邮件（每单只发一次）。</p>
      <div className="overflow-hidden rounded-xl border bg-white">
        <table className="w-full text-sm">
          <thead className="border-b bg-neutral-50 text-left text-xs text-neutral-500">
            <tr>
              <th className="px-4 py-3">邮箱</th>
              <th className="px-4 py-3">金额</th>
              <th className="px-4 py-3">状态</th>
              <th className="px-4 py-3">时间</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {rows.map((r) => (
              <tr key={r.id}>
                <td className="px-4 py-3">{r.email}</td>
                <td className="px-4 py-3">{formatMoney(r.totalCents, r.currency)}</td>
                <td className="px-4 py-3 text-xs">
                  {r.recoveredOrderId ? (
                    <span className="text-green-700">已挽回</span>
                  ) : r.recoveryEmailSentAt ? (
                    <span className="text-neutral-500">已发送挽回邮件</span>
                  ) : (
                    <span className="text-amber-700">待挽回</span>
                  )}
                </td>
                <td className="px-4 py-3 text-neutral-500">{r.createdAt.toLocaleString("zh-CN")}</td>
              </tr>
            ))}
            {rows.length === 0 && <tr><td colSpan={4} className="px-4 py-10 text-center text-neutral-500">暂无弃单</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
