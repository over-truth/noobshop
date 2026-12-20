"use client";

import { useState } from "react";

// Uploads an exported JSON bundle to /admin/settings/import.
export function ImportForm() {
  const [result, setResult] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [mode, setMode] = useState<"merge" | "replace">("merge");
  const [pending, setPending] = useState(false);
  return (
    <form
      className="max-w-xl space-y-3 rounded-xl border bg-white p-4"
      onSubmit={async (event) => {
        event.preventDefault();
        setError(null);
        setResult(null);
        const input = event.currentTarget.elements.namedItem("bundle") as HTMLInputElement;
        const file = input.files?.[0];
        if (!file) return setError("请选择导出文件");
        setPending(true);
        try {
          const bundle = JSON.parse(await file.text());
          const res = await fetch("/admin/settings/import", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ bundle, mode }),
          });
          const body = await res.json();
          if (!res.ok) setError(body.error ?? "导入失败");
          else setResult(`已导入：${Object.entries(body.imported ?? {}).map(([k, v]) => `${k} ${v}`).join("，") || "没有新数据"}`);
        } catch (err) {
          setError(err instanceof Error ? err.message : "导入失败");
        } finally {
          setPending(false);
        }
      }}
    >
      <h2 className="font-medium">导入导出文件</h2>
      <input name="bundle" type="file" accept="application/json" className="block w-full text-sm" />
      <label className="flex items-center gap-2 text-sm">
        <input type="radio" checked={mode === "merge"} onChange={() => setMode("merge")} /> 合并（保留现有数据）
      </label>
      <label className="flex items-center gap-2 text-sm">
        <input type="radio" checked={mode === "replace"} onChange={() => setMode("replace")} /> 替换（先删除现有商品/订单/页面）
      </label>
      {error && <p className="text-sm text-red-600">{error}</p>}
      {result && <p className="text-sm text-green-700">{result}</p>}
      <button disabled={pending} className="rounded-lg bg-neutral-900 px-5 py-2 text-sm text-white disabled:opacity-50">
        {pending ? "导入中..." : "开始导入"}
      </button>
    </form>
  );
}
