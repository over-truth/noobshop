"use client";

import { useRef, useState } from "react";

// Uploads an image to /api/media and returns its public URL.
// Used by the product editor (media list) and store settings (logo).
export function MediaUploader({
  onUploaded,
  label = "上传图片",
}: {
  onUploaded: (asset: { url: string; id: string }) => void;
  label?: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  return (
    <div>
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif,image/svg+xml,image/avif"
        className="hidden"
        onChange={async (event) => {
          const file = event.target.files?.[0];
          if (!file) return;
          setPending(true);
          setError(null);
          try {
            const body = new FormData();
            body.set("file", file);
            const res = await fetch("/api/media", { method: "POST", body });
            const data = await res.json();
            if (!res.ok) setError(data.error ?? "上传失败");
            else onUploaded({ url: data.url, id: data.id });
          } catch (err) {
            setError(err instanceof Error ? err.message : "上传失败");
          } finally {
            setPending(false);
            if (inputRef.current) inputRef.current.value = "";
          }
        }}
      />
      <button type="button" disabled={pending} onClick={() => inputRef.current?.click()} className="rounded-lg border px-3 py-1.5 text-sm disabled:opacity-50">
        {pending ? "上传中..." : label}
      </button>
      {error && <span className="ml-2 text-xs text-red-600">{error}</span>}
    </div>
  );
}
