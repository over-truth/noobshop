"use client";

import { useEffect, useState } from "react";
import { subscribeAction } from "@/app/(storefront)/actions";

export function PopupModal({
  popup,
  storeSlug,
}: {
  popup: { id: string; title: string; body: string; ctaText: string; collectEmail: boolean; delaySeconds: number };
  storeSlug: string;
}) {
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    const key = `noobshop_popup_${popup.id}`;
    if (typeof window === "undefined" || window.localStorage.getItem(key)) return;
    const timer = setTimeout(() => setOpen(true), Math.max(0, popup.delaySeconds) * 1000);
    return () => clearTimeout(timer);
  }, [popup.id, popup.delaySeconds]);

  function close() {
    setOpen(false);
    if (typeof window !== "undefined") window.localStorage.setItem(`noobshop_popup_${popup.id}`, "1");
  }

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" role="dialog" aria-modal="true" aria-labelledby="popup-title">
      <div className="relative w-full max-w-md rounded-2xl bg-white p-8 shadow-xl">
        <button type="button" onClick={close} aria-label="Close" className="absolute right-4 top-4 text-neutral-400 hover:text-neutral-900">
          ✕
        </button>
        <h2 id="popup-title" className="text-xl font-semibold">{popup.title}</h2>
        {popup.body && <p className="mt-2 text-sm text-neutral-600">{popup.body}</p>}
        {done ? (
          <p className="mt-6 text-sm text-green-700">Thanks for subscribing!</p>
        ) : (
          <form
            className="mt-6 space-y-3"
            action={async (formData: FormData) => {
              formData.set("source", "popup");
              const result = await subscribeAction(formData);
              if (result.ok) setDone(true);
            }}
          >
            <input type="hidden" name="store" value={storeSlug} />
            {popup.collectEmail && (
              <input type="email" name="email" required placeholder="you@example.com" className="w-full rounded-lg border px-4 py-3 text-sm" />
            )}
            <button type="submit" className="w-full rounded-lg bg-neutral-900 px-4 py-3 text-sm text-white">
              {popup.ctaText || "Subscribe"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
