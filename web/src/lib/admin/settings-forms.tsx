"use client";

import { useActionState } from "react";
import { updateStoreAction } from "@/app/admin/actions/auth-store";
import type { FormState } from "@/lib/action-state";

export function StoreSettingsForm({
  initial,
}: {
  initial: { name: string; description: string; contactEmail: string; baseCurrency: string; locale: string; country: string };
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(updateStoreAction, null);
  return (
    <form action={action} className="max-w-xl space-y-4 rounded-xl border bg-white p-4">
      <Field label="店铺名称" name="name" defaultValue={initial.name} required />
      <Field label="店铺描述" name="description" defaultValue={initial.description} />
      <Field label="联系邮箱" name="contactEmail" type="email" defaultValue={initial.contactEmail} />
      <div className="grid grid-cols-3 gap-3">
        <label className="block text-sm">
          <span className="mb-1 block font-medium text-neutral-700">基础币种</span>
          <select name="baseCurrency" defaultValue={initial.baseCurrency} className="w-full rounded-lg border px-3 py-2">
            {["USD", "EUR", "GBP", "HKD", "CNY", "JPY"].map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </label>
        <label className="block text-sm">
          <span className="mb-1 block font-medium text-neutral-700">店面语言</span>
          <select name="locale" defaultValue={initial.locale} className="w-full rounded-lg border px-3 py-2">
            <option value="en">English</option>
            <option value="zh">中文</option>
          </select>
        </label>
        <label className="block text-sm">
          <span className="mb-1 block font-medium text-neutral-700">国家</span>
          <input name="country" defaultValue={initial.country} maxLength={2} className="w-full rounded-lg border px-3 py-2" />
        </label>
      </div>
      {state?.error && <p className="text-sm text-red-600">{state.error}</p>}
      {state?.ok && <p className="text-sm text-green-700">{state.message}</p>}
      <button disabled={pending} className="rounded-lg bg-neutral-900 px-6 py-2.5 text-sm text-white disabled:opacity-50">保存</button>
    </form>
  );
}

export function Field({ label, name, type = "text", required, defaultValue, placeholder }: { label: string; name: string; type?: string; required?: boolean; defaultValue?: string; placeholder?: string }) {
  return (
    <label className="block text-sm">
      <span className="mb-1 block font-medium text-neutral-700">{label}</span>
      <input name={name} type={type} required={required} defaultValue={defaultValue} placeholder={placeholder} className="w-full rounded-lg border px-3 py-2" />
    </label>
  );
}
