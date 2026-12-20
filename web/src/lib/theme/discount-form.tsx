"use client";

import { useActionState } from "react";
import { applyDiscountAction } from "@/app/(storefront)/actions";

export function DiscountForm({ storeSlug, currentCode }: { storeSlug: string; currentCode?: string | null }) {
  const [state, formAction, pending] = useActionState(
    async (_prev: { ok?: boolean; error?: string; message?: string } | null, formData: FormData) => applyDiscountAction(formData),
    null as { ok?: boolean; error?: string; message?: string } | null,
  );
  return (
    <form action={formAction} className="space-y-2">
      <input type="hidden" name="store" value={storeSlug} />
      <div className="flex gap-2">
        <input
          name="code"
          defaultValue={currentCode ?? ""}
          placeholder="Discount code"
          className="flex-1 rounded-lg border px-4 py-2.5 text-sm uppercase"
        />
        <button type="submit" disabled={pending} className="rounded-lg border px-4 py-2.5 text-sm disabled:opacity-50">
          {pending ? "..." : "应用"}
        </button>
      </div>
      {state?.error && <p className="text-xs text-red-600">{state.error}</p>}
      {state?.message && <p className="text-xs text-green-700">{state.message}</p>}
    </form>
  );
}
