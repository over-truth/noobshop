import { requireStore } from "@/lib/auth";
import { withStore } from "@/lib/tenant";
import * as schema from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { deleteWebhookAction, revokeApiKeyAction } from "@/app/admin/actions/platform";
import { ApiKeyForm, WebhookForm } from "@/lib/admin/api-forms";

export default async function ApiPage() {
  const { store } = await requireStore("settings");
  const data = await withStore(store.id, async (tx) => {
    const keys = await tx.select().from(schema.apiKeys).where(eq(schema.apiKeys.storeId, store.id));
    const hooks = await tx.select().from(schema.webhookEndpoints).where(eq(schema.webhookEndpoints.storeId, store.id));
    const deliveries = await tx.select().from(schema.webhookDeliveries).where(eq(schema.webhookDeliveries.storeId, store.id)).limit(10);
    return { keys, hooks, deliveries };
  });
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">API 与 Webhook</h1>
        <p className="mt-1 text-sm text-neutral-500">
          开放 API：你的商品、订单与客户数据通过 REST 接口随时可取。鉴权：<code className="rounded bg-neutral-100 px-1">Authorization: Bearer nsk_…</code>
        </p>
      </div>
      <section className="overflow-hidden rounded-xl border bg-white">
        <h2 className="border-b px-4 py-3 font-medium">API 密钥</h2>
        <table className="w-full text-sm">
          <tbody className="divide-y">
            {data.keys.map((k) => (
              <tr key={k.id}>
                <td className="px-4 py-3">{k.name}</td>
                <td className="px-4 py-3 font-mono text-xs">{k.keyPrefix}…</td>
                <td className="px-4 py-3 text-xs text-neutral-400">{k.lastUsedAt ? `最近使用 ${k.lastUsedAt.toLocaleString("zh-CN")}` : "未使用"}</td>
                <td className="px-4 py-3 text-right">
                  <form action={revokeApiKeyAction}><input type="hidden" name="id" value={k.id} /><button className="text-xs text-red-600 underline">吊销</button></form>
                </td>
              </tr>
            ))}
            {data.keys.length === 0 && <tr><td className="px-4 py-6 text-sm text-neutral-500">还没有 API 密钥</td></tr>}
          </tbody>
        </table>
        <div className="border-t p-4"><ApiKeyForm /></div>
      </section>
      <section className="overflow-hidden rounded-xl border bg-white">
        <h2 className="border-b px-4 py-3 font-medium">Webhook</h2>
        <table className="w-full text-sm">
          <tbody className="divide-y">
            {data.hooks.map((h) => (
              <tr key={h.id}>
                <td className="px-4 py-3 font-mono text-xs">{h.url}</td>
                <td className="px-4 py-3 text-xs">{(h.topics as string[]).join(", ")}</td>
                <td className="px-4 py-3 text-right">
                  <form action={deleteWebhookAction}><input type="hidden" name="id" value={h.id} /><button className="text-xs text-red-600 underline">删除</button></form>
                </td>
              </tr>
            ))}
            {data.hooks.length === 0 && <tr><td className="px-4 py-6 text-sm text-neutral-500">还没有 Webhook</td></tr>}
          </tbody>
        </table>
        <div className="border-t p-4"><WebhookForm /></div>
        {data.deliveries.length > 0 && (
          <div className="border-t px-4 py-3 text-xs text-neutral-500">
            最近投递：{data.deliveries.map((d) => `${d.topic}:${d.status}`).join(" · ")}
          </div>
        )}
      </section>
    </div>
  );
}
