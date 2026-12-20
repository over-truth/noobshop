"use client";

import { useActionState } from "react";
import { updateStripeKeysAction } from "@/app/admin/actions/auth-store";
import type { FormState } from "@/lib/action-state";

export function StripeSettingsForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(updateStripeKeysAction, null);
  return (
    <form action={action} className="max-w-xl space-y-4 rounded-xl border bg-white p-4">
      <label className="block text-sm">
        <span className="mb-1 block font-medium text-neutral-700">Secret key（sk_test_… / sk_live_…）</span>
        <input name="secretKey" type="password" placeholder="sk_test_..." required className="w-full rounded-lg border px-3 py-2 font-mono" />
      </label>
      <label className="block text-sm">
        <span className="mb-1 block font-medium text-neutral-700">Publishable key（pk_test_… / pk_live_…）</span>
        <input name="publishableKey" placeholder="pk_test_..." required className="w-full rounded-lg border px-3 py-2 font-mono" />
      </label>
      <label className="block text-sm">
        <span className="mb-1 block font-medium text-neutral-700">Webhook signing secret（可选，whsec_…）</span>
        <input name="webhookSecret" type="password" placeholder="whsec_..." className="w-full rounded-lg border px-3 py-2 font-mono" />
      </label>
      <p className="text-xs text-neutral-400">
        在 Stripe 后台 → Developers → API keys 获取密钥；Webhook 指向 <code className="rounded bg-neutral-100 px-1">/api/stripe/webhook</code>。
      </p>
      {state?.error && <p className="text-sm text-red-600">{state.error}</p>}
      {state?.ok && <p className="text-sm text-green-700">{state.message}</p>}
      <button disabled={pending} className="rounded-lg bg-neutral-900 px-6 py-2.5 text-sm text-white disabled:opacity-50">保存密钥</button>
    </form>
  );
}
