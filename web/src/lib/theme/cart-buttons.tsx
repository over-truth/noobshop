"use client";

import { useTransition } from "react";
import { removeFromCartAction } from "@/app/(storefront)/actions";

export function RemoveFromCartButton({ variantId, storeSlug }: { variantId: string; storeSlug?: string }) {
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => start(async () => {
        const fd = new FormData();
        fd.set("variantId", variantId);
        fd.set("store", storeSlug ?? "");
        await removeFromCartAction(fd);
      })}
      className="text-xs text-neutral-400 underline hover:text-red-600"
    >
      {pending ? "..." : "Remove"}
    </button>
  );
}
