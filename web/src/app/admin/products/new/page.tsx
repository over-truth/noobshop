import { ProductForm } from "@/lib/admin/product-form";
import { requireStore } from "@/lib/auth";

export default async function NewProductPage() {
  await requireStore("products");
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">新建商品</h1>
      <ProductForm />
    </div>
  );
}
