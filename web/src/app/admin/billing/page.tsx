import { PlanCards } from "@/lib/admin/billing";

export default async function BillingPage() {
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">套餐与账单</h1>
      <PlanCards />
    </div>
  );
}
