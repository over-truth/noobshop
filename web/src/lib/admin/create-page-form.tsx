"use client";

import { useActionState } from "react";
import { createPageAction } from "@/app/admin/actions/catalog";
import type { FormState } from "@/lib/action-state";

export function CreatePageForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(createPageAction, null);
  return (
    <form action={action} className="flex flex-wrap items-end gap-3 rounded-xl border bg-white p-4">
      <label className="block text-sm">
        <span className="mb-1 block text-neutral-600">新页面标题</span>
        <input name="title" required placeholder="如：联系我们" className="rounded border px-3 py-2" />
      </label>
      <label className="block text-sm">
        <span className="mb-1 block text-neutral-600">Handle（URL）</span>
        <input name="handle" required placeholder="contact" pattern="[a-z0-9-]+" className="rounded border px-3 py-2" />
      </label>
      <button disabled={pending} className="rounded bg-neutral-900 px-4 py-2 text-sm text-white disabled:opacity-50">创建页面</button>
      {state?.error && <p className="text-xs text-red-600">{state.error}</p>}
      {state?.ok && <p className="text-xs text-green-700">{state.message}</p>}
    </form>
  );
}
