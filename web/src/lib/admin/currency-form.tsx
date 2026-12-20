"use client";

import { useActionState } from "react";
import { saveCurrencyRateAction } from "@/app/admin/actions/catalog";
import type { FormState } from "@/lib/action-state";

export function CurrencyForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(saveCurrencyRateAction, null);
  return (
    <form action={action} className="space-y-3 rounded-xl border bg-white p-4">
      <h2 className="font-medium">添加/更新汇率</h2>
      <label className="block text-sm">
        <span className="mb-1 block text-neutral-600">币种代码</span>
        <input name="currency" required maxLength={3} placeholder="EUR" className="w-full rounded border px-3 py-2 font-mono uppercase" />
      </label>
      <label className="block text-sm">
        <span className="mb-1 block text-neutral-600">汇率（1 USD = ?）</span>
        <input name="rate" required placeholder="0.92" className="w-full rounded border px-3 py-2" />
      </label>
      {state?.error && <p className="text-xs text-red-600">{state.error}</p>}
      {state?.ok && <p className="text-xs text-green-700">{state.message}</p>}
      <button disabled={pending} className="w-full rounded bg-neutral-900 px-3 py-2 text-sm text-white disabled:opacity-50">保存</button>
    </form>
  );
}
