"use client";

import { useActionState, useEffect, useState } from "react";
import { installOfficialThemeAction } from "@/app/admin/actions/theme";
import type { FormState } from "@/lib/action-state";

/**
 * Per-theme install form. The success message is transient: it auto-hides
 * after a few seconds and disappears as soon as this card is (or stops
 * being) the installed theme, so cards never all claim "already switched".
 */
export function ThemeInstallForm({ themeKey, installed }: { themeKey: string; installed: boolean }) {
  const [state, action, pending] = useActionState<FormState, FormData>(installOfficialThemeAction, null);
  const [showMessage, setShowMessage] = useState(false);

  useEffect(() => {
    if (!state?.message) return;
    setShowMessage(true);
    const timer = setTimeout(() => setShowMessage(false), 4000);
    return () => clearTimeout(timer);
  }, [state]);

  // Once the installed theme changes, this card's old outcome is stale.
  useEffect(() => {
    setShowMessage(false);
  }, [installed]);

  const visibleMessage = !installed && showMessage ? state?.message : undefined;

  return (
    <form action={action} className="space-y-2">
      <input type="hidden" name="themeKey" value={themeKey} />
      <button
        disabled={pending || installed}
        className="w-full rounded-lg border px-3 py-1.5 text-sm disabled:bg-neutral-100 disabled:text-neutral-400"
      >
        {installed ? "当前主题" : pending ? "切换中..." : "切换到此主题"}
      </button>
      {visibleMessage && <p className="text-xs text-green-700">{visibleMessage}</p>}
      {state?.error && <p className="text-xs text-red-600">{state.error}</p>}
    </form>
  );
}
