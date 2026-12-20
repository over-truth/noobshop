import { desc } from "drizzle-orm";
import * as schema from "@/lib/db/schema";
import { requireStore } from "@/lib/auth";
import { withStore } from "@/lib/tenant";
import { MarketingTabs } from "@/lib/admin/marketing-tabs";

export default async function SubscribersPage() {
  const { store } = await requireStore("marketing");
  const rows = await withStore(store.id, (tx) => tx.select().from(schema.emailSubscribers).orderBy(desc(schema.emailSubscribers.createdAt)).limit(500));
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">营销</h1>
      <MarketingTabs current="subscribers" />
      <div className="overflow-hidden rounded-xl border bg-white">
        <table className="w-full text-sm">
          <thead className="border-b bg-neutral-50 text-left text-xs text-neutral-500">
            <tr>
              <th className="px-4 py-3">邮箱</th>
              <th className="px-4 py-3">来源</th>
              <th className="px-4 py-3">时间</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {rows.map((r) => (
              <tr key={r.id}>
                <td className="px-4 py-3">{r.email}</td>
                <td className="px-4 py-3">{r.source}</td>
                <td className="px-4 py-3 text-neutral-500">{r.createdAt.toLocaleString("zh-CN")}</td>
              </tr>
            ))}
            {rows.length === 0 && <tr><td colSpan={3} className="px-4 py-10 text-center text-neutral-500">暂无订阅者</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
