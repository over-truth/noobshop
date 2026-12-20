import Link from "next/link";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import * as schema from "@/lib/db/schema";
import { requireStore } from "@/lib/auth";
import { withStore } from "@/lib/tenant";
import { formatMoney } from "@/lib/utils";
import { OrderActions, OrderNote, OrderTags } from "@/lib/admin/order-panels";
import { Badge } from "../page";

export default async function OrderDetailPage({ params }: PageProps<"/admin/orders/[id]">) {
  const { id } = await params;
  const { store } = await requireStore("orders");
  const data = await withStore(store.id, async (tx) => {
    const [order] = await tx.select().from(schema.orders).where(eq(schema.orders.id, id)).limit(1);
    if (!order) return null;
    const items = await tx.select().from(schema.orderItems).where(eq(schema.orderItems.orderId, id));
    const shipments = await tx.select().from(schema.fulfillments).where(eq(schema.fulfillments.orderId, id));
    const refundRows = await tx.select().from(schema.refunds).where(eq(schema.refunds.orderId, id));
    return { order, items, shipments, refunds: refundRows };
  });
  if (!data) notFound();
  const { order, items, shipments, refunds } = data;
  const address = order.shippingAddress as Record<string, string> | null;
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">订单 #{order.number}</h1>
          <p className="text-sm text-neutral-500">{order.placedAt.toLocaleString("zh-CN")}</p>
        </div>
        <div className="flex items-center gap-2">
          <Badge text={order.financialStatus} />
          <Badge text={order.fulfillmentStatus} />
          <Link href="/admin/orders" className="text-sm underline">返回</Link>
        </div>
      </div>
      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="space-y-6">
          <section className="rounded-xl border bg-white">
            <h2 className="border-b px-4 py-3 font-medium">商品</h2>
            <ul className="divide-y">
              {items.map((i) => (
                <li key={i.id} className="flex items-center justify-between px-4 py-3 text-sm">
                  <div>
                    <p className="font-medium">{i.title}</p>
                    <p className="text-xs text-neutral-400">{i.sku ?? ""} × {i.quantity}</p>
                  </div>
                  <span>{formatMoney(i.totalCents, order.currency)}</span>
                </li>
              ))}
            </ul>
            <dl className="space-y-1 border-t px-4 py-3 text-sm">
              <Row label="小计" value={formatMoney(order.subtotalCents, order.currency)} />
              {order.discountCents > 0 && <Row label={`折扣 ${order.discountCode ?? ""}`} value={`-${formatMoney(order.discountCents, order.currency)}`} />}
              <Row label="运费" value={formatMoney(order.shippingCents, order.currency)} />
              <Row label="合计" value={formatMoney(order.totalCents, order.currency)} strong />
            </dl>
          </section>
          <OrderActions orderId={order.id} total={order.totalCents} fulfilled={order.fulfillmentStatus === "fulfilled"} />
          {shipments.length > 0 && (
            <section className="rounded-xl border bg-white p-4 text-sm">
              <h2 className="font-medium">物流</h2>
              <ul className="mt-2 space-y-1">
                {shipments.map((s) => (
                  <li key={s.id}>
                    {s.trackingCompany} · {s.trackingNumber}
                    {s.trackingUrl && <a href={s.trackingUrl} className="ml-2 underline" target="_blank" rel="noreferrer">跟踪</a>}
                  </li>
                ))}
              </ul>
            </section>
          )}
          {refunds.length > 0 && (
            <section className="rounded-xl border bg-white p-4 text-sm">
              <h2 className="font-medium">退款记录</h2>
              <ul className="mt-2 space-y-1">
                {refunds.map((r) => (
                  <li key={r.id}>{formatMoney(r.amountCents, order.currency)} · {r.reason ?? "无理由"} · {r.createdAt.toLocaleDateString("zh-CN")}</li>
                ))}
              </ul>
            </section>
          )}
          <OrderNote orderId={order.id} note={order.note ?? ""} />
          <OrderTags orderId={order.id} tags={(order.tags as string[]) ?? []} />
        </div>
        <aside className="space-y-4">
          <section className="rounded-xl border bg-white p-4 text-sm">
            <h2 className="font-medium">客户</h2>
            <p className="mt-2">{order.email}</p>
          </section>
          <section className="rounded-xl border bg-white p-4 text-sm">
            <h2 className="font-medium">收货地址</h2>
            {address ? (
              <address className="mt-2 not-italic leading-6 text-neutral-600">
                {address.firstName} {address.lastName}<br />
                {address.address1}{address.address2 ? `, ${address.address2}` : ""}<br />
                {address.city} {address.province} {address.postalCode}<br />
                {address.country}
                {address.phone && <><br />{address.phone}</>}
              </address>
            ) : (
              <p className="mt-2 text-neutral-400">无</p>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className={`flex justify-between ${strong ? "font-semibold" : "text-neutral-600"}`}>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}
