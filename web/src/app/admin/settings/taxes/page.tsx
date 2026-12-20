import { eq } from "drizzle-orm";
import { requireStore } from "@/lib/auth";
import { withStore } from "@/lib/tenant";
import * as schema from "@/lib/db/schema";
import { TaxForm } from "@/lib/admin/tax-form";

export default async function TaxesPage() {
  const { store } = await requireStore("settings");
  const tax = await withStore(store.id, async (tx) => {
    const [row] = await tx.select().from(schema.taxSettings).where(eq(schema.taxSettings.storeId, store.id)).limit(1);
    return row;
  });
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">税费</h1>
      <p className="text-sm text-neutral-500">v1 为简化实现：按含税/不含税与默认税率计算，可按国家覆盖税率（JSON）。复杂税则请咨询税务顾问。</p>
      <TaxForm
        initial={{
          taxIncluded: tax?.taxIncluded ?? false,
          defaultRate: (tax?.defaultRateBps ?? 0) / 100,
          rates: JSON.stringify(tax?.rates ?? {}, null, 2),
        }}
      />
    </div>
  );
}
