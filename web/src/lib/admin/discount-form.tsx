"use client";

import { useActionState } from "react";
import { saveDiscountAction } from "@/app/admin/actions/catalog";
import type { FormState } from "@/lib/action-state";

export function DiscountForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(saveDiscountAction, null);
  return (
    <form action={action} className="space-y-3 rounded-xl border bg-white p-4">
      <h2 className="font-medium">新建折扣码</h2>
      <label className="block text-sm">
        <span className="mb-1 block text-neutral-600">折扣码</span>
        <input name="code" required placeholder="WELCOME10" className="w-full rounded border px-3 py-2" />
      </label>
      <div className="grid grid-cols-2 gap-2">
        <label className="block text-sm">
          <span className="mb-1 block text-neutral-600">类型</span>
          <select name="kind" className="w-full rounded border px-3 py-2">
            <option value="percentage">百分比</option>
            <option value="fixed">固定金额（分）</option>
          </select>
        </label>
        <label className="block text-sm">
          <span className="mb-1 block text-neutral-600">数值</span>
          <input name="value" type="number" min="1" required defaultValue={10} className="w-full rounded border px-3 py-2" />
        </label>
      </div>
      <label className="block text-sm">
        <span className="mb-1 block text-neutral-600">最低消费（分，可选）</span>
        <input name="minSubtotalCents" type="number" min="0" className="w-full rounded border px-3 py-2" />
      </label>
      <label className="block text-sm">
        <span className="mb-1 block text-neutral-600">使用次数上限（可选）</span>
        <input name="usageLimit" type="number" min="1" className="w-full rounded border px-3 py-2" />
      </label>
      <label className="block text-sm">
        <span className="mb-1 block text-neutral-600">截止时间（可选）</span>
        <input name="endsAt" type="datetime-local" className="w-full rounded border px-3 py-2" />
      </label>
      <label className="flex items-center gap-2 text-sm">
        <input name="active" type="checkbox" defaultChecked /> 立即启用
      </label>
      {state?.error && <p className="text-xs text-red-600">{state.error}</p>}
      {state?.ok && <p className="text-xs text-green-700">{state.message}</p>}
      <button disabled={pending} className="w-full rounded bg-neutral-900 px-3 py-2 text-sm text-white disabled:opacity-50">创建</button>
    </form>
  );
}
