"use client";

import { useActionState } from "react";
import { addShippingRateAction } from "@/app/admin/actions/catalog";
import type { FormState } from "@/lib/action-state";

export function ShippingRateForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(addShippingRateAction, null);
  return (
    <form action={action} className="space-y-3 rounded-xl border bg-white p-4">
      <h2 className="font-medium">新增运费规则</h2>
      <label className="block text-sm">
        <span className="mb-1 block text-neutral-600">名称</span>
        <input name="name" required placeholder="US Standard" className="w-full rounded border px-3 py-2" />
      </label>
      <label className="block text-sm">
        <span className="mb-1 block text-neutral-600">适用国家（逗号分隔，* 表示其他国家）</span>
        <input name="countries" defaultValue="US" className="w-full rounded border px-3 py-2 font-mono" />
      </label>
      <label className="block text-sm">
        <span className="mb-1 block text-neutral-600">运费（元）</span>
        <input name="price" type="number" step="0.01" min="0" defaultValue="5.00" className="w-full rounded border px-3 py-2" />
      </label>
      <div className="grid grid-cols-2 gap-2">
        <label className="block text-sm">
          <span className="mb-1 block text-neutral-600">最低重量(g)</span>
          <input name="minWeightGrams" type="number" min="0" defaultValue={0} className="w-full rounded border px-3 py-2" />
        </label>
        <label className="block text-sm">
          <span className="mb-1 block text-neutral-600">最高重量(g)</span>
          <input name="maxWeightGrams" type="number" min="0" className="w-full rounded border px-3 py-2" />
        </label>
        <label className="block text-sm">
          <span className="mb-1 block text-neutral-600">最低金额</span>
          <input name="minSubtotal" type="number" step="0.01" min="0" className="w-full rounded border px-3 py-2" />
        </label>
        <label className="block text-sm">
          <span className="mb-1 block text-neutral-600">最高金额</span>
          <input name="maxSubtotal" type="number" step="0.01" min="0" className="w-full rounded border px-3 py-2" />
        </label>
      </div>
      {state?.error && <p className="text-xs text-red-600">{state.error}</p>}
      {state?.ok && <p className="text-xs text-green-700">{state.message}</p>}
      <button disabled={pending} className="w-full rounded bg-neutral-900 px-3 py-2 text-sm text-white disabled:opacity-50">添加规则</button>
    </form>
  );
}
