"use client";

import { useTransition } from "react";
import { switchStoreAction } from "@/app/admin/actions/auth-store";

export function StoreSwitcher({ memberships }: { memberships: { id: string; name: string }[] }) {
  const [pending, start] = useTransition();
  return (
    <form
      action={async (formData: FormData) => {
        start(async () => {
          await switchStoreAction(formData);
        });
      }}
    >
      <select
        name="storeId"
        defaultValue={memberships[0]?.id}
        disabled={pending}
        onChange={(e) => e.currentTarget.form?.requestSubmit()}
        className="max-w-[120px] rounded border bg-transparent px-1 py-0.5 text-xs"
      >
        {memberships.map((m) => (
          <option key={m.id} value={m.id}>
            {m.name}
          </option>
        ))}
      </select>
    </form>
  );
}

export function SubmitButton({ children, className }: { children: React.ReactNode; className?: string }) {
  const [pending, start] = useTransition();
  return (
    <button type="submit" disabled={pending} className={className}>
      {pending ? "处理中..." : children}
    </button>
  );
}
