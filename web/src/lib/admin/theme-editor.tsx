"use client";

import { useActionState, useMemo, useState } from "react";
import { savePageAction } from "@/app/admin/actions/catalog";
import { SECTIONS, sectionDefaults, type SectionDefinition, type ThemeSection } from "@/lib/theme/sections";
import type { FormState } from "@/lib/action-state";

type Lang = "en" | "zh";

function isLocalized(def: SectionDefinition, key: string): boolean {
  return def.fields.some((f) => f.key === key && "localized" in f && f.localized);
}

export function ThemeEditor({
  pageId,
  initialSections,
  title,
  published,
}: {
  pageId: string;
  initialSections: ThemeSection[];
  title: Record<string, string>;
  published: boolean;
}) {
  const [sections, setSections] = useState<ThemeSection[]>(initialSections);
  const [selectedId, setSelectedId] = useState<string | null>(initialSections[0]?.id ?? null);
  const [lang, setLang] = useState<Lang>("en");
  const [addType, setAddType] = useState(SECTIONS[0]?.type ?? "hero");
  const [state, formAction, pending] = useActionState<FormState, FormData>(savePageAction, null);

  const selected = sections.find((s) => s.id === selectedId) ?? null;
  const selectedDef = selected ? SECTIONS.find((d) => d.type === selected.type) : undefined;

  function updateSection(id: string, settings: Record<string, unknown>) {
    setSections((all) => all.map((s) => (s.id === id ? { ...s, settings } : s)));
  }

  function move(id: string, dir: -1 | 1) {
    setSections((all) => {
      const idx = all.findIndex((s) => s.id === id);
      const next = [...all];
      const target = idx + dir;
      if (idx < 0 || target < 0 || target >= next.length) return all;
      [next[idx], next[target]] = [next[target], next[idx]];
      return next;
    });
  }

  function remove(id: string) {
    setSections((all) => all.filter((s) => s.id !== id));
    if (selectedId === id) setSelectedId(null);
  }

  function add() {
    const def = SECTIONS.find((d) => d.type === addType);
    if (!def) return;
    const section: ThemeSection = { id: crypto.randomUUID(), type: addType, settings: sectionDefaults(addType) };
    setSections((all) => [...all, section]);
    setSelectedId(section.id);
  }

  const payload = useMemo(
    () => JSON.stringify({ kind: "home", title, sections, published }),
    [sections, title, published],
  );

  return (
    <div className="grid gap-4 lg:grid-cols-[260px_1fr_340px]">
      {/* Sections list */}
      <aside className="rounded-xl border bg-white">
        <div className="border-b px-3 py-2 text-sm font-medium">区块</div>
        <ul className="divide-y">
          {sections.map((s) => {
            const def = SECTIONS.find((d) => d.type === s.type);
            return (
              <li key={s.id}>
                <button
                  type="button"
                  onClick={() => setSelectedId(s.id)}
                  className={`flex w-full items-center justify-between px-3 py-2 text-left text-sm ${selectedId === s.id ? "bg-neutral-100 font-medium" : "hover:bg-neutral-50"}`}
                >
                  <span>{def?.name ?? s.type}</span>
                  <span className="flex gap-1 text-xs text-neutral-400">
                    <span onClick={(e) => { e.stopPropagation(); move(s.id, -1); }}>↑</span>
                    <span onClick={(e) => { e.stopPropagation(); move(s.id, 1); }}>↓</span>
                    <span onClick={(e) => { e.stopPropagation(); remove(s.id); }} className="text-red-500">×</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
        <div className="flex gap-2 border-t p-2">
          <select value={addType} onChange={(e) => setAddType(e.target.value)} className="min-w-0 flex-1 rounded border px-2 py-1 text-xs">
            {SECTIONS.map((d) => (
              <option key={d.type} value={d.type}>{d.name}</option>
            ))}
          </select>
          <button type="button" onClick={add} className="rounded border px-2 py-1 text-xs">添加</button>
        </div>
      </aside>

      {/* Preview */}
      <div className="rounded-xl border bg-white">
        <div className="flex items-center justify-between border-b px-3 py-2 text-sm">
          <span className="font-medium">预览</span>
          <div className="flex gap-1 text-xs">
            {(["en", "zh"] as Lang[]).map((l) => (
              <button key={l} type="button" onClick={() => setLang(l)} className={`rounded px-2 py-0.5 ${lang === l ? "bg-neutral-900 text-white" : "border"}`}>
                {l === "en" ? "English" : "中文"}
              </button>
            ))}
          </div>
        </div>
        <div className="max-h-[70vh] overflow-y-auto">
          <SectionPreview sections={sections} lang={lang} />
        </div>
      </div>

      {/* Settings panel */}
      <aside className="rounded-xl border bg-white">
        <div className="border-b px-3 py-2 text-sm font-medium">区块设置</div>
        {selected && selectedDef ? (
          <div className="space-y-3 p-3">
            <p className="text-xs text-neutral-500">{selectedDef.description}</p>
            {selectedDef.fields.map((field) => (
              <FieldEditor
                key={field.key}
                field={field}
                localized={isLocalized(selectedDef, field.key)}
                lang={lang}
                value={selected.settings[field.key]}
                onChange={(v) => updateSection(selected.id, { ...selected.settings, [field.key]: v })}
              />
            ))}
          </div>
        ) : (
          <p className="p-3 text-sm text-neutral-500">选择一个区块以编辑。</p>
        )}
        <form action={formAction} className="border-t p-3">
          <input type="hidden" name="pageId" value={pageId} />
          <input type="hidden" name="payload" value={payload} />
          {state?.error && <p className="mb-2 text-xs text-red-600">{state.error}</p>}
          {state?.ok && <p className="mb-2 text-xs text-green-700">{state.message}</p>}
          <button disabled={pending} className="w-full rounded bg-neutral-900 px-3 py-2 text-sm text-white disabled:opacity-50">
            {pending ? "发布中..." : "保存并发布"}
          </button>
        </form>
      </aside>
    </div>
  );
}

function FieldEditor({
  field,
  localized,
  lang,
  value,
  onChange,
}: {
  field: SectionDefinition["fields"][number];
  localized: boolean;
  lang: Lang;
  value: unknown;
  onChange: (v: unknown) => void;
}) {
  if (field.type === "collection") {
    return (
      <label className="block text-sm">
        <span className="mb-1 block text-neutral-600">{field.label}</span>
        <input
          value={typeof value === "string" ? value : ""}
          onChange={(e) => onChange(e.target.value)}
          placeholder="集合 slug（留空表示全部商品）"
          className="w-full rounded border px-2 py-1.5"
        />
      </label>
    );
  }

  const localizedValue = localized ? ((value as Record<string, string>) ?? {}) : null;
  const current = localized ? (localizedValue?.[lang] ?? "") : value;

  function change(v: unknown) {
    if (localized) onChange({ ...(localizedValue ?? {}), [lang]: v });
    else onChange(v);
  }

  const label = (
    <span className="mb-1 block text-neutral-600">
      {field.label}
      {localized && <span className="ml-1 text-xs text-neutral-400">({lang === "en" ? "EN" : "中文"})</span>}
    </span>
  );

  switch (field.type) {
    case "textarea":
      return (
        <label className="block text-sm">
          {label}
          <textarea value={String(current ?? "")} onChange={(e) => change(e.target.value)} rows={3} className="w-full rounded border px-2 py-1.5" />
        </label>
      );
    case "number":
      return (
        <label className="block text-sm">
          {label}
          <input type="number" min={field.min} max={field.max} value={Number(current ?? 0)} onChange={(e) => change(Number(e.target.value))} className="w-full rounded border px-2 py-1.5" />
        </label>
      );
    case "boolean":
      return (
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={Boolean(current)} onChange={(e) => change(e.target.checked)} />
          {field.label}
        </label>
      );
    case "select":
      return (
        <label className="block text-sm">
          {label}
          <select value={String(current ?? "")} onChange={(e) => change(e.target.value)} className="w-full rounded border px-2 py-1.5">
            {field.options.map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
        </label>
      );
    case "color":
      return (
        <label className="block text-sm">
          {label}
          <input type="color" value={String(current ?? "#000000")} onChange={(e) => change(e.target.value)} className="h-8 w-full rounded border" />
        </label>
      );
    default:
      return (
        <label className="block text-sm">
          {label}
          <input value={String(current ?? "")} onChange={(e) => change(e.target.value)} className="w-full rounded border px-2 py-1.5" />
        </label>
      );
  }
}

// Lightweight in-editor preview: approximates the storefront look without
// loading store data, so merchants see structure, copy, and styles instantly.
function SectionPreview({ sections, lang }: { sections: ThemeSection[]; lang: Lang }) {
  function t(settings: Record<string, unknown>, key: string): string {
    const v = settings[key];
    if (v && typeof v === "object") return (v as Record<string, string>)[lang] ?? (v as Record<string, string>).en ?? "";
    return v == null ? "" : String(v);
  }
  return (
    <div className="space-y-3 p-3 text-sm">
      {sections.map((s) => {
        switch (s.type) {
          case "announcement-bar":
            return (
              <div key={s.id} className="rounded px-3 py-1.5 text-center text-xs" style={{ background: String(s.settings.background ?? "#111"), color: String(s.settings.foreground ?? "#fff") }}>
                {t(s.settings, "text")}
              </div>
            );
          case "hero":
            return (
              <div key={s.id} className="flex min-h-[140px] flex-col items-center justify-center rounded bg-neutral-800 p-6 text-center text-white">
                <p className="text-xl font-semibold">{t(s.settings, "heading")}</p>
                <p className="mt-1 text-xs text-white/70">{t(s.settings, "subheading")}</p>
                <span className="mt-3 rounded-full bg-white px-4 py-1 text-xs text-neutral-900">{t(s.settings, "ctaLabel") || "Shop"}</span>
              </div>
            );
          case "product-grid":
            return (
              <div key={s.id} className="rounded border p-3">
                <p className="mb-2 font-medium">{t(s.settings, "heading")}</p>
                <div className="grid grid-cols-3 gap-2">
                  {Array.from({ length: Math.min(Number(s.settings.limit ?? 6), 6) }, (_, i) => (
                    <div key={i} className="aspect-square rounded bg-neutral-100" />
                  ))}
                </div>
              </div>
            );
          case "image-with-text":
            return (
              <div key={s.id} className="grid grid-cols-2 gap-3 rounded border p-3">
                <div className="aspect-video rounded bg-neutral-100" />
                <div>
                  <p className="font-medium">{t(s.settings, "heading")}</p>
                  <p className="mt-1 text-xs text-neutral-500">{t(s.settings, "body")}</p>
                </div>
              </div>
            );
          case "testimonial-carousel":
            return (
              <div key={s.id} className="rounded bg-neutral-100 p-4 text-center">
                <p className="text-xs italic">“{t(s.settings, "quote1")}”</p>
                <p className="mt-1 text-[10px] text-neutral-500">{String(s.settings.author1 ?? "")}</p>
              </div>
            );
          case "newsletter":
            return (
              <div key={s.id} className="rounded border p-4 text-center">
                <p className="font-medium">{t(s.settings, "heading")}</p>
                <div className="mx-auto mt-2 flex max-w-xs gap-1">
                  <div className="flex-1 rounded border px-2 py-1 text-xs text-neutral-400">you@example.com</div>
                  <div className="rounded bg-neutral-900 px-2 py-1 text-xs text-white">{t(s.settings, "buttonLabel")}</div>
                </div>
              </div>
            );
          default:
            return (
              <div key={s.id} className="rounded border border-dashed p-3 text-xs text-neutral-500">
                {t(s.settings, "heading") || t(s.settings, "content") || s.type}
              </div>
            );
        }
      })}
    </div>
  );
}
