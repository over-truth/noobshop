"use client";

import { useActionState } from "react";
import Link from "next/link";
import { loginAction, registerAction } from "@/app/admin/actions/auth-store";
import type { FormState } from "@/lib/action-state";

export function AuthForm({ mode }: { mode: "login" | "register" }) {
  const action = mode === "login" ? loginAction : registerAction;
  const [state, formAction, pending] = useActionState<FormState, FormData>(action, null);
  return (
    <form action={formAction} className="space-y-4">
      {mode === "register" && (
        <>
          <Field label="店铺名称" name="storeName" required placeholder="如：Aurora Studio" />
          <Field label="你的名字（可选）" name="name" placeholder="如：Liu" />
        </>
      )}
      <Field label="邮箱" name="email" type="email" required placeholder="you@example.com" />
      <Field label="密码" name="password" type="password" required placeholder={mode === "register" ? "至少 8 位" : ""} />
      {state?.error && <p className="rounded-md bg-red-50 p-3 text-sm text-red-700">{state.error}</p>}
      <button type="submit" disabled={pending} className="w-full rounded-lg bg-neutral-900 px-4 py-2.5 text-sm font-medium text-white disabled:opacity-50">
        {pending ? "请稍候..." : mode === "login" ? "登录" : "创建店铺"}
      </button>
      {mode === "register" && (
        <p className="text-xs text-neutral-400">
          注册即表示同意我们的 <Link className="underline" href="/pages/terms">服务条款</Link> 与{" "}
          <Link className="underline" href="/pages/privacy">隐私政策</Link>。
        </p>
      )}
    </form>
  );
}

function Field({ label, name, type = "text", required, placeholder }: { label: string; name: string; type?: string; required?: boolean; placeholder?: string }) {
  return (
    <label className="block text-sm">
      <span className="mb-1 block font-medium text-neutral-700">{label}</span>
      <input name={name} type={type} required={required} placeholder={placeholder} className="w-full rounded-lg border px-3 py-2" />
    </label>
  );
}
