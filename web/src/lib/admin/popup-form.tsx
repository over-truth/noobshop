"use client";

import { useActionState } from "react";
import { savePopupAction } from "@/app/admin/actions/catalog";
import type { FormState } from "@/lib/action-state";

export function PopupForm({ initial }: { initial?: { id: string; titleEn: string; titleZh: string; bodyEn: string; bodyZh: string; ctaEn: string; ctaZh: string; collectEmail: boolean; delaySeconds: number; active: boolean } }) {
  const [state, action, pending] = useActionState<FormState, FormData>(savePopupAction, null);
  return (
    <form action={action} className="space-y-3 rounded-xl border bg-white p-4">
      <h2 className="font-medium">{initial ? "编辑弹窗" : "新建弹窗"}</h2>
      <input type="hidden" name="id" value={initial?.id ?? ""} />
      <label className="block text-sm">
        <span className="mb-1 block text-neutral-600">标题（英文）</span>
        <input name="titleEn" required defaultValue={initial?.titleEn} className="w-full rounded border px-3 py-2" />
      </label>
      <label className="block text-sm">
        <span className="mb-1 block text-neutral-600">标题（中文）</span>
        <input name="titleZh" defaultValue={initial?.titleZh} className="w-full rounded border px-3 py-2" />
      </label>
      <label className="block text-sm">
        <span className="mb-1 block text-neutral-600">正文（英文）</span>
        <textarea name="bodyEn" rows={2} defaultValue={initial?.bodyEn} className="w-full rounded border px-3 py-2" />
      </label>
      <label className="block text-sm">
        <span className="mb-1 block text-neutral-600">正文（中文）</span>
        <textarea name="bodyZh" rows={2} defaultValue={initial?.bodyZh} className="w-full rounded border px-3 py-2" />
      </label>
      <div className="grid grid-cols-2 gap-2">
        <label className="block text-sm">
          <span className="mb-1 block text-neutral-600">按钮（英文）</span>
          <input name="ctaEn" defaultValue={initial?.ctaEn ?? "Get 10% off"} className="w-full rounded border px-3 py-2" />
        </label>
        <label className="block text-sm">
          <span className="mb-1 block text-neutral-600">按钮（中文）</span>
          <input name="ctaZh" defaultValue={initial?.ctaZh ?? "领取 9 折"} className="w-full rounded border px-3 py-2" />
        </label>
      </div>
      <label className="block text-sm">
        <span className="mb-1 block text-neutral-600">延迟显示（秒）</span>
        <input name="delaySeconds" type="number" min="0" defaultValue={initial?.delaySeconds ?? 5} className="w-full rounded border px-3 py-2" />
      </label>
      <div className="flex gap-4 text-sm">
        <label className="flex items-center gap-2"><input type="checkbox" name="collectEmail" defaultChecked={initial?.collectEmail ?? true} /> 收集邮箱</label>
        <label className="flex items-center gap-2"><input type="checkbox" name="active" defaultChecked={initial?.active ?? false} /> 启用</label>
      </div>
      {state?.error && <p className="text-xs text-red-600">{state.error}</p>}
      {state?.ok && <p className="text-xs text-green-700">{state.message}</p>}
      <button disabled={pending} className="w-full rounded bg-neutral-900 px-3 py-2 text-sm text-white disabled:opacity-50">保存弹窗</button>
    </form>
  );
}
