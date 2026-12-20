"use client";

import { useActionFormState } from "./use-action-form-state";
import { updateDomainAction, verifyDomainAction } from "@/app/admin/actions/platform";

export function DomainsForm({ domains }: { domains: { id: string; hostname: string; verified: boolean }[] }) {
  return (
    <div className="space-y-4">
      <AddDomainForm />
      {domains.length > 0 && (
        <div className="space-y-2 rounded-xl border bg-white p-4 text-sm">
          <h2 className="font-medium">验证域名</h2>
          {domains.map((d) => (
            <VerifyRow key={d.id} domain={d} />
          ))}
        </div>
      )}
    </div>
  );
}

function AddDomainForm() {
  const [state, action, pending] = useActionFormState(updateDomainAction);
  return (
    <form action={action} className="space-y-3 rounded-xl border bg-white p-4">
      <h2 className="font-medium">添加域名</h2>
      <input name="hostname" placeholder="shop.example.com" required className="w-full rounded border px-3 py-2 font-mono text-sm" />
      {state?.error && <p className="text-xs text-red-600">{state.error}</p>}
      {state?.ok && <p className="text-xs text-green-700">{state.message}</p>}
      <button disabled={pending} className="w-full rounded bg-neutral-900 px-3 py-2 text-sm text-white disabled:opacity-50">添加</button>
    </form>
  );
}

function VerifyRow({ domain }: { domain: { id: string; hostname: string; verified: boolean } }) {
  const [state, action, pending] = useActionFormState(verifyDomainAction);
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="font-mono text-xs">{domain.hostname}</span>
      {domain.verified ? (
        <span className="text-xs text-green-700">已验证</span>
      ) : (
        <form action={action}>
          <input type="hidden" name="id" value={domain.id} />
          <button disabled={pending} className="rounded border px-2 py-1 text-xs disabled:opacity-50">验证 DNS</button>
        </form>
      )}
      {state?.error && <span className="text-xs text-red-600">{state.error}</span>}
    </div>
  );
}
