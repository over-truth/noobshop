"use client";

import { useActionState } from "react";
import { forgotPasswordAction, resetPasswordAction } from "@/app/admin/actions/auth-store";
import type { FormState } from "@/lib/action-state";

function Field(props: { label: string; name: string; type?: string }) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-medium text-neutral-700">{props.label}</span>
      <input name={props.name} type={props.type ?? "text"} required className="w-full rounded border px-3 py-2" />
    </label>
  );
}

export function ForgotPasswordForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(forgotPasswordAction, null);
  return (
    <form action={action} className="space-y-4">
      <Field label="邮箱" name="email" type="email" />
      {state?.error && <p className="text-sm text-red-600">{state.error}</p>}
      {state?.ok && <p className="text-sm text-green-700">{state.message}</p>}
      <button disabled={pending} className="w-full rounded bg-neutral-900 px-4 py-2 text-sm text-white disabled:opacity-50">
        发送重置邮件
      </button>
    </form>
  );
}

export function ResetPasswordForm({ token }: { token: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(resetPasswordAction, null);
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="token" value={token} />
      <Field label="新密码（至少 8 位）" name="password" type="password" />
      <Field label="确认新密码" name="confirm" type="password" />
      {state?.error && <p className="text-sm text-red-600">{state.error}</p>}
      <button disabled={pending} className="w-full rounded bg-neutral-900 px-4 py-2 text-sm text-white disabled:opacity-50">
        设置新密码
      </button>
    </form>
  );
}
