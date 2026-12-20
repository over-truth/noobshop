import Link from "next/link";
import { notFound } from "next/navigation";
import { eq, and } from "drizzle-orm";
import * as schema from "@/lib/db/schema";
import { findStoreBySlug } from "@/lib/tenant-lookup";
import { withStore } from "@/lib/tenant";
import { formatMoney } from "@/lib/utils";

export default async function ThanksPage({ searchParams }: PageProps<"/checkout/thanks">) {
  const sp = await searchParams;
  const slug = typeof sp.store === "string" ? sp.store : "demo";
  const orderNumber = Number(sp.order ?? 0);
  const store = await findStoreBySlug(slug);
  if (!store) notFound();
  const order = orderNumber
    ? await withStore(store.id, async (tx) => {
        const [row] = await tx
          .select()
          .from(schema.orders)
          .where(and(eq(schema.orders.storeId, store.id), eq(schema.orders.number, orderNumber)))
          .limit(1);
        if (!row) return null;
        const items = await tx.select().from(schema.orderItems).where(eq(schema.orderItems.orderId, row.id));
        return { order: row, items };
      })
    : null;

  return (
    <div className="mx-auto max-w-2xl px-4 py-16 text-center">
      <h1 className="text-3xl font-semibold tracking-tight">Thank you!</h1>
      {order ? (
        <>
          <p className="mt-3 text-neutral-600">
            Your order <strong>#{order.order.number}</strong> is confirmed. A receipt was sent to {order.order.email}.
          </p>
          <div className="mt-8 rounded-xl border p-6 text-left">
            <ul className="space-y-2 text-sm">
              {order.items.map((i) => (
                <li key={i.id} className="flex justify-between">
                  <span>{i.title} × {i.quantity}</span>
                  <span>{formatMoney(i.totalCents, order.order.currency)}</span>
                </li>
              ))}
            </ul>
            <div className="mt-4 flex justify-between border-t pt-3 font-medium">
              <span>Total</span>
              <span>{formatMoney(order.order.totalCents, order.order.currency)}</span>
            </div>
          </div>
        </>
      ) : (
        <p className="mt-3 text-neutral-600">Your order is confirmed.</p>
      )}
      <Link href={`/?store=${slug}`} className="mt-8 inline-block rounded-full bg-neutral-900 px-6 py-3 text-sm text-white">
        Continue shopping
      </Link>
    </div>
  );
}
