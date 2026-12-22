"use client";

import { useActionState, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { saveProductAction } from "@/app/admin/actions/catalog";
import { MediaUploader } from "@/lib/admin/media-uploader";
import type { FormState } from "@/lib/action-state";

type Localized = Record<string, string>;
type Variant = {
  key: string;
  title: string;
  sku: string;
  optionValues: { name: string; value: string }[];
  price: string;
  compareAt: string;
  weight: string;
  inventory: string;
};
type Option = { name: string; values: string[] };

export type ProductFormInitial = {
  id?: string;
  slug: string;
  status: string;
  title: Localized;
  description: Localized;
  seoTitle: Localized;
  seoDescription: Localized;
  options: Option[];
  media: { url: string; alt: string }[];
  variants: { title: string; sku: string; optionValues: { name: string; value: string }[]; priceCents: number; compareAtCents: number | null; weightGrams: number; inventoryQty: number }[];
};

const empty: ProductFormInitial = {
  slug: "",
  status: "draft",
  title: { en: "", zh: "" },
  description: { en: "", zh: "" },
  seoTitle: { en: "", zh: "" },
  seoDescription: { en: "", zh: "" },
  options: [],
  media: [],
  variants: [],
};

function centsToInput(cents: number | null | undefined): string {
  return cents == null ? "" : (cents / 100).toFixed(2);
}

function inputToCents(value: string): number {
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) : 0;
}

function slugifyTitle(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

// Generates the full cartesian variant matrix from option values.
function variantsFromOptions(options: Option[]): { name: string; value: string }[][] {
  const active = options.filter((o) => o.name.trim() && o.values.filter((v) => v.trim()).length > 0);
  if (active.length === 0) return [[]];
  let combos: { name: string; value: string }[][] = [[]];
  for (const opt of active) {
    const values = opt.values.map((v) => v.trim()).filter(Boolean);
    combos = combos.flatMap((combo) => values.map((value) => [...combo, { name: opt.name.trim(), value }]));
  }
  return combos;
}

function SectionTitle({ children, done }: { children: React.ReactNode; done?: boolean }) {
  return (
    <h2 className="font-medium">
      {children}
      {done && <span className="ml-2 text-green-600" aria-label="已完成">✓</span>}
    </h2>
  );
}

export function ProductForm({ initial }: { initial?: ProductFormInitial }) {
  const data = initial ?? empty;
  const [slug, setSlug] = useState(data.slug);
  // Once the merchant edits the slug by hand we stop auto-generating it.
  const [slugEdited, setSlugEdited] = useState(Boolean(data.slug));
  const [status, setStatus] = useState(data.status);
  const [title, setTitle] = useState<Localized>(data.title);
  const [description, setDescription] = useState<Localized>(data.description);
  const [seoTitle, setSeoTitle] = useState<Localized>(data.seoTitle);
  const [seoDescription, setSeoDescription] = useState<Localized>(data.seoDescription);
  const [options, setOptions] = useState<Option[]>(data.options);
  const [media, setMedia] = useState(data.media);
  const [variants, setVariants] = useState<Variant[]>(() =>
    data.variants.length > 0
      ? data.variants.map((v, i) => ({
          key: `v${i}`,
          title: v.title,
          sku: v.sku ?? "",
          optionValues: v.optionValues,
          price: centsToInput(v.priceCents),
          compareAt: centsToInput(v.compareAtCents),
          weight: String(v.weightGrams),
          inventory: String(v.inventoryQty),
        }))
      : // New product: start with one editable "Default" row so the required
        // price field is visible immediately instead of an empty table.
        [{ key: "v-default", title: "Default", sku: "", optionValues: [], price: "", compareAt: "", weight: "0", inventory: "0" }],
  );
  const [brokenImages, setBrokenImages] = useState<ReadonlySet<string>>(new Set());
  const [showMoreFields, setShowMoreFields] = useState(false);
  const [state, formAction, pending] = useActionState<FormState, FormData>(saveProductAction, null);
  const router = useRouter();

  // Keeps the variant matrix in sync with the option definitions.
  function regenerateVariants() {
    const combos = variantsFromOptions(options);
    setVariants((prev) =>
      combos.map((combo, i) => {
        const existing = prev.find((v) => JSON.stringify(v.optionValues) === JSON.stringify(combo));
        const title = combo.map((c) => c.value).join(" / ") || "Default";
        return (
          existing ?? {
            key: `v${i}-${Date.now()}`,
            title,
            sku: "",
            optionValues: combo,
            price: prev[0]?.price ?? "0.00",
            compareAt: "",
            weight: "0",
            inventory: "0",
          }
        );
      }),
    );
  }

  const payload = useMemo(
    () =>
      JSON.stringify({
        slug,
        status,
        title,
        description,
        seoTitle,
        seoDescription,
        options,
        media,
        variants: variants.map((v) => ({
          title: v.title,
          sku: v.sku || null,
          optionValues: v.optionValues,
          priceCents: inputToCents(v.price),
          compareAtCents: v.compareAt ? inputToCents(v.compareAt) : null,
          weightGrams: Math.max(0, Math.trunc(Number(v.weight) || 0)),
          inventoryQty: Math.trunc(Number(v.inventory) || 0),
          trackInventory: true,
        })),
      }),
    [slug, status, title, description, seoTitle, seoDescription, options, media, variants],
  );

  // Glanceable completeness: what a sellable product still needs, at a look
  // (progress bar + chips up top, save-bar reminder at the bottom).
  const checks = [
    { label: "标题", done: title.en.trim().length > 0 },
    { label: "图片", done: media.some((m) => m.url.trim().length > 0) },
    { label: "价格", done: variants.some((v) => Number(v.price) > 0) },
    { label: "描述", done: description.en.trim().length > 0 },
  ];
  const doneCount = checks.filter((c) => c.done).length;
  const pct = Math.round((doneCount / checks.length) * 100);
  const missing = checks.filter((c) => !c.done).map((c) => c.label);

  const appendMedia = (asset: { url: string }) => setMedia((m) => [...m, { url: asset.url, alt: "" }]);
  const replaceMainImage = (asset: { url: string }) =>
    setMedia((m) => (m.length === 0 ? [{ url: asset.url, alt: "" }] : [{ url: asset.url, alt: m[0].alt }, ...m.slice(1)]));
  const makeMainImage = (index: number) => setMedia((m) => (index === 0 ? m : [m[index], ...m.slice(0, index), ...m.slice(index + 1)]));

  const mainImage = media[0];

  return (
    <form
      action={(fd) => {
        formAction(fd);
        setTimeout(() => router.push("/admin/products"), 800);
      }}
      className="space-y-6"
    >
      <input type="hidden" name="id" value={data.id ?? ""} />
      <input type="hidden" name="payload" value={payload} />
      {state?.error && <p className="rounded-md bg-red-50 p-3 text-sm text-red-700">{state.error}</p>}
      {state?.ok && <p className="rounded-md bg-green-50 p-3 text-sm text-green-700">{state.message}</p>}

      <div className="rounded-xl border bg-white p-4">
        <div className="flex items-baseline justify-between gap-3">
          <p className="font-medium">商品完整度 {pct}%</p>
          <p className="text-xs text-neutral-400">带 * 必填，其余随时可补</p>
        </div>
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-neutral-100">
          <div className="h-full rounded-full bg-teal-600 transition-all" style={{ width: `${pct}%` }} />
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {checks.map((check) => (
            <span
              key={check.label}
              className={`rounded-full px-2.5 py-1 text-xs ${check.done ? "bg-green-100 font-medium text-green-800" : "bg-neutral-100 text-neutral-500"}`}
            >
              {check.done ? "✓" : "○"} {check.label}
            </span>
          ))}
          {slug && <span className="rounded-full bg-neutral-100 px-2.5 py-1 font-mono text-xs text-neutral-500">/{slug}</span>}
        </div>
      </div>

      <section className="rounded-xl border bg-white p-4">
        <SectionTitle done={title.en.trim().length > 0 && slug.trim().length > 0}>1 · 基本信息</SectionTitle>
        <div className="mt-3 grid gap-3">
          <LangField
            label="商品标题"
            required
            placeholders={{ en: "Handmade Linen Tote", zh: "手工亚麻托特包" }}
            value={title}
            onChange={(next) => {
              setTitle(next);
              if (!slugEdited) setSlug(slugifyTitle(next.en ?? ""));
            }}
          />
          <LangField
            label="商品描述"
            multiline
            placeholders={{
              en: "One or two sentences: material, size, who it's for",
              zh: "一两句话：材质、尺寸、适合谁",
            }}
            value={description}
            onChange={setDescription}
          />
          <label className="block text-sm">
            <span className="mb-1 block font-medium text-neutral-700">Slug（URL）<span className="text-red-600">*</span></span>
            <input
              value={slug}
              onChange={(e) => {
                setSlugEdited(true);
                setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-"));
              }}
              placeholder="linen-tote（填英文标题时自动生成）"
              className="w-full rounded-lg border px-3 py-2"
            />
          </label>
          <label className="block text-sm">
            <span className="mb-1 block font-medium text-neutral-700">状态</span>
            <select value={status} onChange={(e) => setStatus(e.target.value)} className="rounded-lg border px-3 py-2">
              <option value="draft">草稿（仅后台可见）</option>
              <option value="active">已上架</option>
              <option value="archived">已归档</option>
            </select>
          </label>
        </div>
      </section>

      <section className="rounded-xl border bg-white p-4">
        <div className="flex items-center justify-between">
          <SectionTitle done={checks[1].done}>2 · 图片</SectionTitle>
          <span className="text-xs text-neutral-400">第一张是主图，点缩略图可换主图</span>
        </div>
        <div className="mt-3 flex flex-col gap-4 sm:flex-row">
          <div className="shrink-0 sm:w-72">
            <div className="flex aspect-[4/3] items-center justify-center overflow-hidden rounded-xl border border-dashed bg-neutral-50">
              {mainImage?.url && !brokenImages.has(mainImage.url) ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={mainImage.url}
                  alt={mainImage.alt || "商品主图预览"}
                  className="h-full w-full object-cover"
                  onError={() => setBrokenImages((prev) => new Set(prev).add(mainImage.url))}
                />
              ) : mainImage?.url ? (
                <span className="px-3 text-center text-xs text-red-500">主图加载失败，请换一个链接或重新上传</span>
              ) : (
                <div className="flex flex-col items-center gap-2 p-4 text-center">
                  <span className="text-3xl leading-none text-neutral-300">＋</span>
                  <MediaUploader label="上传第一张图片" onUploaded={replaceMainImage} />
                </div>
              )}
            </div>
            {mainImage?.url && (
              <div className="mt-2">
                <MediaUploader label="替换主图" onUploaded={replaceMainImage} />
              </div>
            )}
          </div>

          <div className="min-w-0 flex-1 space-y-3">
            {media.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {media.map((m, i) => (
                  <div key={i} className="relative">
                    <button
                      type="button"
                      onClick={() => makeMainImage(i)}
                      title={i === 0 ? "主图" : "点此设为主图"}
                      className={`flex h-16 w-16 items-center justify-center overflow-hidden rounded-lg border bg-neutral-50 ${i === 0 ? "ring-2 ring-teal-600" : "hover:ring-2 hover:ring-neutral-300"}`}
                    >
                      {m.url && !brokenImages.has(m.url) ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={m.url}
                          alt={m.alt || "商品图片预览"}
                          className="h-full w-full object-cover"
                          onError={() => setBrokenImages((prev) => new Set(prev).add(m.url))}
                        />
                      ) : (
                        <span className={`px-1 text-center text-[10px] leading-tight ${m.url ? "text-red-500" : "text-neutral-400"}`}>
                          {m.url ? "加载失败" : "无图片"}
                        </span>
                      )}
                    </button>
                    <button
                      type="button"
                      aria-label="删除图片"
                      onClick={() => setMedia((all) => all.filter((_, j) => j !== i))}
                      className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-neutral-900 text-[11px] text-white"
                    >
                      ×
                    </button>
                    {i === 0 && <span className="mt-0.5 block text-center text-[10px] text-neutral-400">主图</span>}
                  </div>
                ))}
              </div>
            )}
            <div className="space-y-2">
              {media.map((m, i) => (
                <div key={i} className="flex gap-2">
                  <input value={m.url} onChange={(e) => setMedia((all) => all.map((x, j) => (j === i ? { ...x, url: e.target.value } : x)))} placeholder="https://..." className="flex-1 rounded-lg border px-3 py-2 text-sm" />
                  <input value={m.alt} onChange={(e) => setMedia((all) => all.map((x, j) => (j === i ? { ...x, alt: e.target.value } : x)))} placeholder="替代文本（例：托特包正面图）" className="w-44 rounded-lg border px-3 py-2 text-sm" />
                </div>
              ))}
            </div>
            <div className="flex items-center gap-3">
              <MediaUploader label="上传图片" onUploaded={appendMedia} />
              <button type="button" className="text-sm underline" onClick={() => setMedia((m) => [...m, { url: "", alt: "" }])}>粘贴图片链接</button>
            </div>
          </div>
        </div>
      </section>

      <section className="rounded-xl border bg-white p-4">
        <div className="flex items-center justify-between">
          <h2 className="font-medium">3 · 规格（如 尺寸 / 颜色）</h2>
          <button type="button" className="text-sm underline" onClick={() => setOptions((o) => [...o, { name: "", values: [""] }])}>添加规格</button>
        </div>
        <div className="mt-3 space-y-3">
          {options.map((opt, i) => (
            <div key={i} className="flex flex-wrap items-center gap-2">
              <input value={opt.name} onChange={(e) => setOptions((all) => all.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} placeholder="名称，如 Size" className="w-32 rounded-lg border px-3 py-2 text-sm" />
              <input value={opt.values.join(", ")} onChange={(e) => setOptions((all) => all.map((x, j) => (j === i ? { ...x, values: e.target.value.split(",") } : x)))} placeholder="值，逗号分隔：S, M, L" className="flex-1 rounded-lg border px-3 py-2 text-sm" />
              <button type="button" onClick={() => setOptions((all) => all.filter((_, j) => j !== i))} className="text-sm text-red-600">删除</button>
            </div>
          ))}
          {options.length === 0 && <p className="text-sm text-neutral-400">只有一个款式时不用加规格，下方价格表填默认规格即可。</p>}
          {options.length > 0 && (
            <button type="button" onClick={regenerateVariants} className="rounded-lg border px-3 py-1.5 text-sm">生成规格组合</button>
          )}
        </div>
      </section>

      <section className="rounded-xl border bg-white p-4">
        <div className="flex items-center justify-between">
          <SectionTitle done={checks[2].done}>4 · 价格与库存</SectionTitle>
          <div className="flex items-center gap-3">
            <button type="button" className="text-sm underline" onClick={() => setShowMoreFields((v) => !v)}>
              {showMoreFields ? "收起更多字段" : "更多字段（SKU / 划线价 / 重量）"}
            </button>
            <button type="button" className="text-sm underline" onClick={() => setVariants((v) => [...v, { key: `v-${Date.now()}`, title: "Default", sku: "", optionValues: [], price: "", compareAt: "", weight: "0", inventory: "0" }])}>添加规格</button>
          </div>
        </div>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-neutral-500">
              <tr>
                <th className="py-2 pr-2">规格</th>
                {showMoreFields && <th className="py-2 pr-2">SKU</th>}
                <th className="py-2 pr-2">价格<span className="text-red-600">*</span></th>
                {showMoreFields && <th className="py-2 pr-2">划线价</th>}
                {showMoreFields && <th className="py-2 pr-2">重量(g)</th>}
                <th className="py-2 pr-2">库存</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {variants.map((v, i) => (
                <tr key={v.key}>
                  <td className="py-1 pr-2"><input value={v.title} onChange={(e) => setVariants((all) => all.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)))} className="w-36 rounded border px-2 py-1" /></td>
                  {showMoreFields && (
                    <td className="py-1 pr-2"><input value={v.sku} placeholder="选填，如 TOTE-NAT-001" onChange={(e) => setVariants((all) => all.map((x, j) => (j === i ? { ...x, sku: e.target.value } : x)))} className="w-32 rounded border px-2 py-1" /></td>
                  )}
                  <td className="py-1 pr-2">
                    <div className="flex items-center gap-1">
                      <span className="text-neutral-400">$</span>
                      <input value={v.price} placeholder="0.00" inputMode="decimal" onChange={(e) => setVariants((all) => all.map((x, j) => (j === i ? { ...x, price: e.target.value } : x)))} className="w-20 rounded border px-2 py-1" />
                    </div>
                  </td>
                  {showMoreFields && (
                    <td className="py-1 pr-2"><input value={v.compareAt} placeholder="选填" onChange={(e) => setVariants((all) => all.map((x, j) => (j === i ? { ...x, compareAt: e.target.value } : x)))} className="w-20 rounded border px-2 py-1" /></td>
                  )}
                  {showMoreFields && (
                    <td className="py-1 pr-2"><input value={v.weight} onChange={(e) => setVariants((all) => all.map((x, j) => (j === i ? { ...x, weight: e.target.value } : x)))} className="w-16 rounded border px-2 py-1" /></td>
                  )}
                  <td className="py-1 pr-2"><input value={v.inventory} onChange={(e) => setVariants((all) => all.map((x, j) => (j === i ? { ...x, inventory: e.target.value } : x)))} className="w-16 rounded border px-2 py-1" /></td>
                  <td><button type="button" onClick={() => setVariants((all) => all.filter((_, j) => j !== i))} className="text-red-600">×</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <details
        className="rounded-xl border bg-white p-4"
        open={Boolean(seoTitle.en || seoTitle.zh || seoDescription.en || seoDescription.zh)}
      >
        <summary className="cursor-pointer font-medium">5 · SEO（可选，不填自动用标题和描述）</summary>
        <div className="mt-3 grid gap-3">
          <LangField label="SEO 标题" value={seoTitle} onChange={setSeoTitle} />
          <LangField label="SEO 描述" value={seoDescription} onChange={setSeoDescription} multiline />
        </div>
      </details>

      <div className="sticky bottom-4 z-10 flex items-center justify-between gap-3 rounded-xl border bg-white/95 px-4 py-3 shadow-lg backdrop-blur">
        <p className="text-sm text-neutral-600">
          {missing.length > 0 ? (
            <>
              还差：<span className="font-medium text-red-600">{missing.join("、")}</span>
            </>
          ) : (
            <span className="font-medium text-green-700">✓ 信息完整，可以保存</span>
          )}
        </p>
        <button type="submit" disabled={pending} className="rounded-lg bg-neutral-900 px-6 py-2.5 text-sm text-white disabled:opacity-50">
          {pending ? "保存中..." : "保存商品"}
        </button>
      </div>
    </form>
  );
}

function LangField({
  label,
  value,
  onChange,
  multiline,
  required,
  placeholders,
}: {
  label: string;
  value: Localized;
  onChange: (v: Localized) => void;
  multiline?: boolean;
  required?: boolean;
  placeholders?: { en?: string; zh?: string };
}) {
  return (
    <div>
      <p className="mb-1 text-sm font-medium text-neutral-700">
        {label}
        {required && <span className="text-red-600">*</span>}
      </p>
      <div className="grid gap-2 md:grid-cols-2">
        {(["en", "zh"] as const).map((lang) => (
          <label key={lang} className="block text-sm">
            <span className="mb-1 block text-xs text-neutral-400">
              {lang === "en" ? "English（店面）" : "中文（可选）"}
              {required && lang === "en" ? <span className="text-red-600"> *必填</span> : null}
            </span>
            {multiline ? (
              <textarea value={value[lang] ?? ""} placeholder={placeholders?.[lang]} onChange={(e) => onChange({ ...value, [lang]: e.target.value })} rows={3} className="w-full rounded-lg border px-3 py-2" />
            ) : (
              <input value={value[lang] ?? ""} placeholder={placeholders?.[lang]} onChange={(e) => onChange({ ...value, [lang]: e.target.value })} className="w-full rounded-lg border px-3 py-2" />
            )}
          </label>
        ))}
      </div>
    </div>
  );
}
