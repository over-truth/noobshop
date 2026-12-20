import { desc } from "drizzle-orm";
import * as schema from "@/lib/db/schema";
import { requireStore } from "@/lib/auth";
import { withStore } from "@/lib/tenant";
import { MarketingTabs } from "@/lib/admin/marketing-tabs";
import { deletePopupAction } from "@/app/admin/actions/catalog";
import { PopupForm } from "@/lib/admin/popup-form";

export default async function PopupsPage() {
  const { store } = await requireStore("marketing");
  const rows = await withStore(store.id, (tx) => tx.select().from(schema.popups).orderBy(desc(schema.popups.createdAt)));
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">营销</h1>
      <MarketingTabs current="popups" />
      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        <div className="space-y-3">
          {rows.map((p) => {
            const title = p.title as Record<string, string>;
            return (
              <div key={p.id} className="rounded-xl border bg-white p-4">
                <div className="flex items-center justify-between">
                  <p className="font-medium">{title.zh || title.en || "未命名弹窗"}</p>
                  <span className={`rounded-full px-2 py-0.5 text-xs ${p.active ? "bg-green-100 text-green-800" : "bg-neutral-100 text-neutral-500"}`}>
                    {p.active ? "启用中" : "已停用"}
                  </span>
                </div>
                <p className="mt-1 text-xs text-neutral-500">延迟 {p.delaySeconds}s · {p.collectEmail ? "收集邮箱" : "仅展示"}</p>
                <form action={deletePopupAction} className="mt-2 text-right"><input type="hidden" name="id" value={p.id} /><button className="text-xs text-red-600 underline">删除</button></form>
              </div>
            );
          })}
          {rows.length === 0 && <p className="rounded-xl border bg-white p-6 text-sm text-neutral-500">还没有弹窗。</p>}
        </div>
        <PopupForm />
      </div>
    </div>
  );
}
