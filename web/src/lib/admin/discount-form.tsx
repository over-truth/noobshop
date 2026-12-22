"use client";

import { useActionState, useEffect, useState } from "react";
import { saveDiscountAction } from "@/app/admin/actions/catalog";
import type { FormState } from "@/lib/action-state";

// "New discount" button opening a modal dialog. The list stays the focus of
// the page; creating a code is a focused task in the dialog. On success the
// dialog closes and a confirmation line remains under the button; on error
// the dialog stays open with the message inline.
export function DiscountForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(saveDiscountAction, null);
  const [open, setOpen] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open]);

  useEffect(() => {
    if (!state?.ok || !submitted) return;
    const timer = setTimeout(() => setOpen(false), 900);
    return () => clearTimeout(timer);
  }, [state, submitted]);

  return (
    <div className="self-start space-y-2">
      <button
        type="button"
        onClick={() => {
          setSubmitted(false);
          setOpen(true);
        }}
        className="w-full rounded-xl border bg-white px-4 py-3 text-left font-medium shadow-sm hover:bg-neutral-50"
      >
        ＋ 新建折扣码
      </button>
      {state?.ok && submitted && !open && <p className="text-xs text-green-700">{state.message}</p>}

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/40" onClick={() => setOpen(false)} aria-hidden="true" />
          <form
            action={action}
            onSubmit={() => setSubmitted(true)}
            role="dialog"
            aria-modal="true"
            aria-label="新建折扣码"
            className="relative max-h-[90vh] w-full max-w-md space-y-3 overflow-y-auto rounded-xl bg-white p-5 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">新建折扣码</h2>
              <button type="button" onClick={() => setOpen(false)} aria-label="关闭" className="rounded-full px-2 py-0.5 text-neutral-500 hover:bg-neutral-100">
                ×
              </button>
            </div>
            <label className="block text-sm">
              <span className="mb-1 block text-neutral-600">折扣码 *</span>
              <input name="code" required placeholder="WELCOME10" className="w-full rounded border px-3 py-2" autoFocus />
            </label>
            <div className="grid grid-cols-2 gap-2">
              <label className="block text-sm">
                <span className="mb-1 block text-neutral-600">类型</span>
                <select name="kind" className="w-full rounded border px-3 py-2">
                  <option value="percentage">百分比</option>
                  <option value="fixed">固定金额（分）</option>
                </select>
              </label>
              <label className="block text-sm">
                <span className="mb-1 block text-neutral-600">数值 *</span>
                <input name="value" type="number" min="1" required defaultValue={10} className="w-full rounded border px-3 py-2" />
              </label>
            </div>
            <label className="block text-sm">
              <span className="mb-1 block text-neutral-600">最低消费（分，可选）</span>
              <input name="minSubtotalCents" type="number" min="0" className="w-full rounded border px-3 py-2" />
            </label>
            <label className="block text-sm">
              <span className="mb-1 block text-neutral-600">使用次数上限（可选）</span>
              <input name="usageLimit" type="number" min="1" className="w-full rounded border px-3 py-2" />
            </label>
            <label className="block text-sm">
              <span className="mb-1 block text-neutral-600">截止时间（可选）</span>
              <input name="endsAt" type="datetime-local" className="w-full rounded border px-3 py-2" />
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input name="active" type="checkbox" defaultChecked /> 立即启用
            </label>
            {state?.error && <p className="text-xs text-red-600">{state.error}</p>}
            {state?.ok && submitted && <p className="text-xs text-green-700">{state.message}</p>}
            <div className="flex gap-2 pt-1">
              <button type="button" onClick={() => setOpen(false)} className="flex-1 rounded-lg border px-3 py-2 text-sm">
                取消
              </button>
              <button disabled={pending} className="flex-1 rounded-lg bg-neutral-900 px-3 py-2 text-sm text-white disabled:opacity-50">
                {pending ? "创建中..." : "创建"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
