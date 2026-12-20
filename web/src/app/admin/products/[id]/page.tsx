import Link from "next/link";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import * as schema from "@/lib/db/schema";
import { requireStore } from "@/lib/auth";
import { withStore } from "@/lib/tenant";
import { ProductForm } from "@/lib/admin/product-form";

export default async function EditProductPage({ params }: PageProps<"/admin/products/[id]">) {
  const { id } = await params;
  const { store } = await requireStore("products");
  const data = await withStore(store.id, async (tx) => {
    const [product] = await tx.select().from(schema.products).where(eq(schema.products.id, id)).limit(1);
    if (!product) return null;
    const variants = await tx.select().from(schema.productVariants).where(eq(schema.productVariants.productId, id));
    return { product, variants };
  });
  if (!data) notFound();
  const { product, variants } = data;
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">编辑商品</h1>
        <Link href="/admin/products" className="text-sm underline">返回列表</Link>
      </div>
      <ProductForm
        initial={{
          id: product.id,
          slug: product.slug,
          status: product.status,
          title: product.title as Record<string, string>,
          description: product.description as Record<string, string>,
          seoTitle: product.seoTitle as Record<string, string>,
          seoDescription: product.seoDescription as Record<string, string>,
          options: product.options as { name: string; values: string[] }[],
          media: product.media as { url: string; alt: string }[],
          variants: variants.map((v) => ({
            title: v.title,
            sku: v.sku ?? "",
            optionValues: v.optionValues as { name: string; value: string }[],
            priceCents: v.priceCents,
            compareAtCents: v.compareAtCents,
            weightGrams: v.weightGrams,
            inventoryQty: v.inventoryQty,
          })),
        }}
      />
    </div>
  );
}
