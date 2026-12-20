import { eq } from "drizzle-orm";
import { requireStore } from "@/lib/auth";
import { withStore } from "@/lib/tenant";
import * as schema from "@/lib/db/schema";
import { deleteDomainAction } from "@/app/admin/actions/platform";
import { DomainsForm } from "@/lib/admin/domains-form";

export default async function DomainsPage() {
  const { store } = await requireStore("settings");
  const rows = await withStore(store.id, (tx) => tx.select().from(schema.domains).where(eq(schema.domains.storeId, store.id)));
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">域名</h1>
      <p className="text-sm text-neutral-500">
        v1 默认使用子域名店面；添加自定义域名后，将 DNS 的 CNAME 指向 <code className="rounded bg-neutral-100 px-1">{process.env.STORE_HOST ?? "noobshop.example"}</code> 并点击验证。
      </p>
      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="overflow-hidden rounded-xl border bg-white">
          <table className="w-full text-sm">
            <thead className="border-b bg-neutral-50 text-left text-xs text-neutral-500">
              <tr><th className="px-4 py-3">域名</th><th className="px-4 py-3">状态</th><th /></tr>
            </thead>
            <tbody className="divide-y">
              {rows.map((d) => (
                <tr key={d.id}>
                  <td className="px-4 py-3 font-mono">{d.hostname}</td>
                  <td className="px-4 py-3 text-xs">{d.verified ? <span className="text-green-700">已验证</span> : <span className="text-amber-700">待验证</span>}</td>
                  <td className="px-4 py-3 text-right">
                    <form action={deleteDomainAction}><input type="hidden" name="id" value={d.id} /><button className="text-xs text-red-600 underline">删除</button></form>
                  </td>
                </tr>
              ))}
              {rows.length === 0 && <tr><td colSpan={3} className="px-4 py-10 text-center text-neutral-500">还没有自定义域名</td></tr>}
            </tbody>
          </table>
        </div>
        <DomainsForm domains={rows.map((d) => ({ id: d.id, hostname: d.hostname, verified: d.verified }))} />
      </div>
    </div>
  );
}
