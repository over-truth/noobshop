"use client";

import { useActionState } from "react";
import { installOfficialThemeAction } from "@/app/admin/actions/theme";
import type { FormState } from "@/lib/action-state";

export function ThemeInstallForm({ themeKey, installed }: { themeKey: string; installed: boolean }) {
  const [state, action, pending] = useActionState<FormState, FormData>(installOfficialThemeAction, null);
  return (
    <form action={action} className="space-y-2">
      <input type="hidden" name="themeKey" value={themeKey} />
      <button
        disabled={pending || installed}
        className="w-full rounded-lg border px-3 py-1.5 text-sm disabled:bg-neutral-100 disabled:text-neutral-400"
      >
        {installed ? "当前主题" : pending ? "切换中..." : "切换到此主题"}
      </button>
      {state?.message && <p className="text-xs text-green-700">{state.message}</p>}
      {state?.error && <p className="text-xs text-red-600">{state.error}</p>}
    </form>
  );
}
