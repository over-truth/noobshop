"use client";

import { useActionState } from "react";
import { createApiKeyAction, createWebhookAction } from "@/app/admin/actions/platform";
import type { FormState } from "@/lib/action-state";

export function ApiKeyForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(createApiKeyAction, null);
  return (
    <form action={action} className="space-y-2">
      <div className="flex gap-2">
        <input name="name" placeholder="密钥名称，如 Zapier" className="flex-1 rounded border px-3 py-2 text-sm" />
        <button disabled={pending} className="rounded bg-neutral-900 px-4 py-2 text-sm text-white disabled:opacity-50">生成密钥</button>
      </div>
      {state?.ok && (
        <div className="rounded bg-green-50 p-3 text-sm">
          <p className="font-medium text-green-800">密钥只显示一次，请立即保存：</p>
          <code className="mt-1 block break-all rounded bg-white p-2 font-mono text-xs">{state.message}</code>
        </div>
      )}
      {state?.error && <p className="text-xs text-red-600">{state.error}</p>}
    </form>
  );
}

export function WebhookForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(createWebhookAction, null);
  return (
    <form action={action} className="space-y-2">
      <input name="url" required placeholder="https://your-app.example/webhooks/noobshop" className="w-full rounded border px-3 py-2 text-sm" />
      <input name="topics" defaultValue="order.created" placeholder="事件，逗号分隔：order.created, order.fulfilled, order.refunded" className="w-full rounded border px-3 py-2 text-sm" />
      <button disabled={pending} className="rounded bg-neutral-900 px-4 py-2 text-sm text-white disabled:opacity-50">添加 Webhook</button>
      {state?.error && <p className="text-xs text-red-600">{state.error}</p>}
      {state?.ok && <p className="text-xs text-green-700">{state.message}</p>}
    </form>
  );
}
