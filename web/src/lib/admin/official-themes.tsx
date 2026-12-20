"use client";

import { useActionState } from "react";
import { installOfficialThemeAction } from "@/app/admin/actions/theme";
import { OFFICIAL_THEMES } from "@/lib/theme/official";
import type { FormState } from "@/lib/action-state";

export function OfficialThemes({ installed }: { installed: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(installOfficialThemeAction, null);
  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-medium">官方主题</h2>
        {state?.message && <span className="text-xs text-green-700">{state.message}</span>}
        {state?.error && <span className="text-xs text-red-600">{state.error}</span>}
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        {OFFICIAL_THEMES.map((theme) => (
          <div key={theme.key} className="overflow-hidden rounded-xl border bg-white">
            <div className="flex h-28 items-center justify-center" style={{ background: theme.colorScheme.muted }}>
              <div className="space-y-1.5 text-center">
                <p className="text-lg font-semibold" style={{ color: theme.colorScheme.foreground }}>
                  {theme.name}
                </p>
                <span className="inline-block rounded-full px-3 py-1 text-xs text-white" style={{ background: theme.colorScheme.accent }}>
                  Aa
                </span>
              </div>
            </div>
            <div className="space-y-2 p-4">
              <p className="text-sm font-medium">{theme.name}{installed === theme.name ? " · 使用中" : ""}</p>
              <p className="text-xs text-neutral-500">{theme.description}</p>
              <form action={action}>
                <input type="hidden" name="themeKey" value={theme.key} />
                <button
                  disabled={pending || installed === theme.name}
                  className="w-full rounded-lg border px-3 py-1.5 text-sm disabled:bg-neutral-100 disabled:text-neutral-400"
                >
                  {installed === theme.name ? "当前主题" : "切换到此主题"}
                </button>
              </form>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
