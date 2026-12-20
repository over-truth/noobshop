"use client";

import { useActionState } from "react";
import { updateTaxAction } from "@/app/admin/actions/catalog";
import type { FormState } from "@/lib/action-state";

export function TaxForm({ initial }: { initial: { taxIncluded: boolean; defaultRate: number; rates: string } }) {
  const [state, action, pending] = useActionState<FormState, FormData>(updateTaxAction, null);
  return (
    <form action={action} className="max-w-xl space-y-4 rounded-xl border bg-white p-4">
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="taxIncluded" defaultChecked={initial.taxIncluded} /> 商品价格已含税
      </label>
      <label className="block text-sm">
        <span className="mb-1 block font-medium text-neutral-700">默认税率（%）</span>
        <input name="defaultRate" type="number" step="0.01" min="0" max="100" defaultValue={initial.defaultRate} className="w-full rounded-lg border px-3 py-2" />
      </label>
      <label className="block text-sm">
        <span className="mb-1 block font-medium text-neutral-700">按国家覆盖（JSON，如 {'{"DE": 19, "US-CA": 7.25}'}）</span>
        <textarea name="rates" rows={6} defaultValue={initial.rates} className="w-full rounded-lg border px-3 py-2 font-mono text-xs" />
      </label>
      {state?.error && <p className="text-sm text-red-600">{state.error}</p>}
      {state?.ok && <p className="text-sm text-green-700">{state.message}</p>}
      <button disabled={pending} className="rounded-lg bg-neutral-900 px-6 py-2.5 text-sm text-white disabled:opacity-50">保存</button>
    </form>
  );
}
