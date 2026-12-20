"use client";

import { useActionState } from "react";
import { inviteStaffAction } from "@/app/admin/actions/auth-store";
import type { FormState } from "@/lib/action-state";

export function InviteStaffForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(inviteStaffAction, null);
  return (
    <form action={action} className="space-y-3 rounded-xl border bg-white p-4">
      <h2 className="font-medium">添加成员</h2>
      <p className="text-xs text-neutral-500">对方需先注册 noobshop 账号。</p>
      <input name="email" type="email" required placeholder="member@example.com" className="w-full rounded border px-3 py-2 text-sm" />
      <select name="role" className="w-full rounded border px-3 py-2 text-sm">
        <option value="staff">运营</option>
        <option value="support">客服</option>
        <option value="owner">店主</option>
      </select>
      {state?.error && <p className="text-xs text-red-600">{state.error}</p>}
      {state?.ok && <p className="text-xs text-green-700">{state.message}</p>}
      <button disabled={pending} className="w-full rounded bg-neutral-900 px-3 py-2 text-sm text-white disabled:opacity-50">添加</button>
    </form>
  );
}
