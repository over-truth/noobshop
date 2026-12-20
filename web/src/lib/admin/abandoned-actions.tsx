"use client";

import { useActionState } from "react";
import { sendAbandonedEmailsAction } from "@/app/admin/actions/platform";
import type { FormState } from "@/lib/action-state";

export function AbandonedActions() {
  const [state, action, pending] = useActionState<FormState, FormData>(sendAbandonedEmailsAction, null);
  return (
    <form action={action} className="flex items-center gap-3">
      <button disabled={pending} className="rounded-lg bg-neutral-900 px-4 py-2 text-sm text-white disabled:opacity-50">
        {pending ? "处理中..." : "扫描弃单并发送挽回邮件"}
      </button>
      {state?.message && <span className="text-xs text-neutral-500">{state.message}</span>}
      {state?.error && <span className="text-xs text-red-600">{state.error}</span>}
    </form>
  );
}
