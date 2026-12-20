import Link from "next/link";
import { desc, sql } from "drizzle-orm";
import * as schema from "@/lib/db/schema";
import { requireStore } from "@/lib/auth";
import { withStore } from "@/lib/tenant";
import { formatMoney } from "@/lib/utils";
import { deleteProductAction, duplicateProductAction } from "@/app/admin/actions/catalog";

export default async function ProductsPage({ searchParams }: PageProps<"/admin/products">) {
  const { store } = await requireStore("products");
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.toLowerCase() : "";
  const rows = await withStore(store.id, async (tx) => {
    const products = await tx.select().from(schema.products).orderBy(desc(schema.products.createdAt));
    const variants = await tx.select().from(schema.productVariants);
    return products.map((p) => {
      const vs = variants.filter((v) => v.productId === p.id);
      return {
        ...p,
        titleText: ((p.title as Record<string, string>).zh ?? (p.title as Record<string, string>).en ?? "") as string,
        minPrice: vs.length ? Math.min(...vs.map((v) => v.priceCents)) : 0,
        stock: vs.reduce((n, v) => n + v.inventoryQty, 0),
        variantCount: vs.length,
      };
    });
  });
  const filtered = q ? rows.filter((r) => r.titleText.toLowerCase().includes(q) || r.slug.includes(q)) : rows;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">商品</h1>
        <Link href="/admin/products/new" className="rounded-lg bg-neutral-900 px-4 py-2 text-sm text-white">新建商品</Link>
      </div>
      <form className="flex gap-2" action="/admin/products">
        <input name="q" defaultValue={q} placeholder="搜索商品" className="w-full max-w-xs rounded-lg border px-3 py-2 text-sm" />
        <button className="rounded-lg border px-4 py-2 text-sm">搜索</button>
      </form>
      <div className="overflow-hidden rounded-xl border bg-white">
        <table className="w-full text-sm">
          <thead className="border-b bg-neutral-50 text-left text-xs text-neutral-500">
            <tr>
              <th className="px-4 py-3">商品</th>
              <th className="px-4 py-3">状态</th>
              <th className="px-4 py-3">库存</th>
              <th className="px-4 py-3">价格</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y">
            {filtered.map((p) => (
              <tr key={p.id} className="hover:bg-neutral-50">
                <td className="px-4 py-3">
                  <Link href={`/admin/products/${p.id}`} className="font-medium hover:underline">{p.titleText || p.slug}</Link>
                  <p className="text-xs text-neutral-400">/{p.slug} · {p.variantCount} 个规格</p>
                </td>
                <td className="px-4 py-3">
                  <StatusBadge status={p.status} />
                </td>
                <td className="px-4 py-3">{p.stock}</td>
                <td className="px-4 py-3">{formatMoney(p.minPrice, store.baseCurrency)}</td>
                <td className="px-4 py-3">
                  <div className="flex justify-end gap-2 text-xs">
                    <form action={duplicateProductAction}><input type="hidden" name="id" value={p.id} /><button className="underline">复制</button></form>
                    <form action={deleteProductAction}><input type="hidden" name="id" value={p.id} /><button className="text-red-600 underline">删除</button></form>
                  </div>
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr><td colSpan={5} className="px-4 py-10 text-center text-neutral-500">还没有商品</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, [string, string]> = {
    active: ["已上架", "bg-green-100 text-green-800"],
    draft: ["草稿", "bg-neutral-100 text-neutral-600"],
    archived: ["已归档", "bg-amber-100 text-amber-800"],
  };
  const [label, cls] = map[status] ?? [status, "bg-neutral-100"];
  return <span className={`rounded-full px-2 py-0.5 text-xs ${cls}`}>{label}</span>;
}
