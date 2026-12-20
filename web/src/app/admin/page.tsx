import Link from "next/link";
import { desc, eq, sql } from "drizzle-orm";
import * as schema from "@/lib/db/schema";
import { requireStore } from "@/lib/auth";
import { withStore } from "@/lib/tenant";
import { formatMoney } from "@/lib/utils";

export default async function AdminHome({ searchParams }: PageProps<"/admin">) {
  const { store } = await requireStore();
  const sp = await searchParams;
  const denied = typeof sp.denied === "string" ? sp.denied : null;
  const stats = await withStore(store.id, async (tx) => {
    const [orderStats] = await tx
      .select({
        count: sql<number>`count(*)::int`,
        revenue: sql<number>`coalesce(sum(total_cents), 0)::int`,
      })
      .from(schema.orders)
      .where(eq(schema.orders.financialStatus, "paid"));
    const [productCount] = await tx.select({ n: sql<number>`count(*)::int` }).from(schema.products);
    const [subscriberCount] = await tx.select({ n: sql<number>`count(*)::int` }).from(schema.emailSubscribers);
    const recent = await tx.select().from(schema.orders).orderBy(desc(schema.orders.placedAt)).limit(5);
    return { orderStats, productCount, subscriberCount, recent };
  });
  const trialLeft = store.trialEndsAt ? Math.max(0, Math.ceil((store.trialEndsAt.getTime() - Date.now()) / 86_400_000)) : null;
  return (
    <div className="space-y-6">
      {denied && (
        <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
          你的角色没有访问「{denied}」的权限。请联系店主调整角色。
        </p>
      )}
      <div>
        <h1 className="text-2xl font-semibold">概览</h1>
        <p className="mt-1 text-sm text-neutral-500">
          {trialLeft !== null && store.subscriptionStatus === "trialing"
            ? `试用期还剩 ${trialLeft} 天 · `
            : ""}
          店面：{process.env.STORE_PUBLIC_URL ?? "localhost:3000"}（子域名模式）
        </p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="已支付订单" value={String(stats.orderStats?.count ?? 0)} />
        <Stat label="总收入" value={formatMoney(stats.orderStats?.revenue ?? 0, store.baseCurrency)} />
        <Stat label="商品" value={String(stats.productCount?.n ?? 0)} />
        <Stat label="邮件订阅者" value={String(stats.subscriberCount?.n ?? 0)} />
      </div>
      <div className="rounded-xl border bg-white">
        <div className="flex items-center justify-between border-b px-4 py-3">
          <h2 className="font-medium">最近订单</h2>
          <Link href="/admin/orders" className="text-sm underline">全部订单</Link>
        </div>
        {stats.recent.length === 0 ? (
          <p className="p-4 text-sm text-neutral-500">
            还没有订单。去 <Link className="underline" href="/admin/products">添加商品</Link>，然后在店面下单试试。
          </p>
        ) : (
          <ul className="divide-y">
            {stats.recent.map((o) => (
              <li key={o.id}>
                <Link href={`/admin/orders/${o.id}`} className="flex items-center justify-between px-4 py-3 text-sm hover:bg-neutral-50">
                  <span>
                    #{o.number} · {o.email}
                  </span>
                  <span className="text-neutral-500">{formatMoney(o.totalCents, o.currency)} · {o.financialStatus}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border bg-white p-4">
      <p className="text-xs text-neutral-500">{label}</p>
      <p className="mt-1 text-xl font-semibold">{value}</p>
    </div>
  );
}
