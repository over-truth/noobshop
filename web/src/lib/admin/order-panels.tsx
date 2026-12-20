"use client";

import { useActionState } from "react";
import { cancelOrderAction, fulfillOrderAction, refundOrderAction, saveOrderNoteAction, saveOrderTagsAction } from "@/app/admin/actions/orders";
import type { FormState } from "@/lib/action-state";

export function OrderActions({ orderId, total, fulfilled }: { orderId: string; total: number; fulfilled: boolean }) {
  const [fulfillState, fulfillAction, fulfilling] = useActionState<FormState, FormData>(fulfillOrderAction, null);
  const [refundState, refundAction, refunding] = useActionState<FormState, FormData>(refundOrderAction, null);
  const [voidState, voidAction, voidPending] = useActionState<FormState, FormData>(cancelOrderAction, null);
  return (
    <section className="rounded-xl border bg-white p-4">
      <h2 className="font-medium">操作</h2>
      <div className="mt-3 grid gap-3 md:grid-cols-2">
        {!fulfilled && (
          <form action={fulfillAction} className="space-y-2 text-sm">
            <input type="hidden" name="orderId" value={orderId} />
            <p className="font-medium text-neutral-700">标记发货</p>
            <input name="trackingCompany" placeholder="物流公司（如 UPS）" className="w-full rounded border px-2 py-1.5" />
            <input name="trackingNumber" placeholder="物流单号" required className="w-full rounded border px-2 py-1.5" />
            <input name="trackingUrl" placeholder="跟踪链接（可选）" className="w-full rounded border px-2 py-1.5" />
            <button disabled={fulfilling} className="rounded bg-neutral-900 px-3 py-1.5 text-white disabled:opacity-50">确认发货</button>
            {fulfillState?.error && <p className="text-xs text-red-600">{fulfillState.error}</p>}
            {fulfillState?.ok && <p className="text-xs text-green-700">{fulfillState.message}</p>}
          </form>
        )}
        <form action={refundAction} className="space-y-2 text-sm">
          <input type="hidden" name="orderId" value={orderId} />
          <p className="font-medium text-neutral-700">退款</p>
          <input name="amount" type="number" step="0.01" min="0" placeholder={`金额（默认全额 ${(total / 100).toFixed(2)}）`} className="w-full rounded border px-2 py-1.5" />
          <input name="reason" placeholder="原因（可选）" className="w-full rounded border px-2 py-1.5" />
          <button disabled={refunding} className="rounded border border-red-600 px-3 py-1.5 text-red-600 disabled:opacity-50">发起退款</button>
          {refundState?.error && <p className="text-xs text-red-600">{refundState.error}</p>}
          {refundState?.ok && <p className="text-xs text-green-700">{refundState.message}</p>}
        </form>
      </div>
      <form action={voidAction} className="mt-3">
        <input type="hidden" name="orderId" value={orderId} />
        <button disabled={voidPending} className="text-xs text-neutral-400 underline">作废订单</button>
        {voidState?.ok && <span className="ml-2 text-xs text-green-700">{voidState.message}</span>}
      </form>
    </section>
  );
}

export function OrderNote({ orderId, note }: { orderId: string; note: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveOrderNoteAction, null);
  return (
    <form action={action} className="rounded-xl border bg-white p-4">
      <input type="hidden" name="orderId" value={orderId} />
      <label className="text-sm font-medium">内部备注</label>
      <textarea name="note" defaultValue={note} rows={3} className="mt-2 w-full rounded border px-3 py-2 text-sm" />
      <div className="mt-2 flex items-center gap-3">
        <button disabled={pending} className="rounded border px-3 py-1.5 text-sm">保存备注</button>
        {state?.ok && <span className="text-xs text-green-700">{state.message}</span>}
      </div>
    </form>
  );
}

export function OrderTags({ orderId, tags }: { orderId: string; tags: string[] }) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveOrderTagsAction, null);
  return (
    <form action={action} className="rounded-xl border bg-white p-4">
      <input type="hidden" name="orderId" value={orderId} />
      <label className="text-sm font-medium">标签（逗号分隔）</label>
      <input name="tags" defaultValue={tags.join(", ")} className="mt-2 w-full rounded border px-3 py-2 text-sm" />
      <div className="mt-2 flex items-center gap-3">
        <button disabled={pending} className="rounded border px-3 py-1.5 text-sm">保存标签</button>
        {state?.ok && <span className="text-xs text-green-700">{state.message}</span>}
      </div>
    </form>
  );
}
