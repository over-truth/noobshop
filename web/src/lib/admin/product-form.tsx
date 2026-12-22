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

function slugifyTitle(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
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

      <section className="rounded-xl border bg-white p-4">
        <h2 className="font-medium">1 · 基本信息</h2>
        <p className="mt-1 text-xs text-neutral-500">买家在店面看到的标题和描述。<span className="text-red-600">*</span> 为必填；英文标题必填，中文留空时店面显示英文。</p>
        <div className="mt-3 grid gap-3">
          <LangField
            label="商品标题"
            required
            value={title}
            onChange={(next) => {
              setTitle(next);
              if (!slugEdited) setSlug(slugifyTitle(next.en ?? ""));
            }}
          />
          <LangField label="商品描述" value={description} onChange={setDescription} multiline />
          <label className="block text-sm">
            <span className="mb-1 block font-medium text-neutral-700">Slug（URL）<span className="text-red-600">*</span></span>
            <input
              value={slug}
              onChange={(e) => {
                setSlugEdited(true);
                setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-"));
              }}
              placeholder="linen-tote"
              className="w-full rounded-lg border px-3 py-2"
            />
            <span className="mt-1 block text-xs text-neutral-400">显示在网址里，如 /products/linen-tote。没填会根据英文标题自动生成，只能用小写字母、数字和连字符。</span>
          </label>
          <label className="block text-sm">
            <span className="mb-1 block font-medium text-neutral-700">状态</span>
            <select value={status} onChange={(e) => setStatus(e.target.value)} className="rounded-lg border px-3 py-2">
              <option value="draft">草稿</option>
              <option value="active">上架</option>
              <option value="archived">归档</option>
            </select>
            <span className="mt-1 block text-xs text-neutral-400">草稿只在后台可见，不会出现在店面。</span>
          </label>
        </div>
      </section>

      <section className="rounded-xl border bg-white p-4">
        <div className="flex items-center justify-between">
          <h2 className="font-medium">2 · 图片</h2>
          <div className="flex items-center gap-3">
            <MediaUploader
              onUploaded={(asset) => setMedia((m) => [...m, { url: asset.url, alt: "" }])}
            />
            <button type="button" className="text-sm underline" onClick={() => setMedia((m) => [...m, { url: "", alt: "" }])}>手工添加 URL</button>
          </div>
        </div>
        <p className="mt-1 text-xs text-neutral-500">建议至少一张主图（第一张），店面商品页和商品列表都会用它。上传后或填写链接后，左侧立即显示预览；显示「加载失败」说明链接不可用。</p>
        <div className="mt-3 space-y-2">
          {media.map((m, i) => (
            <div key={i} className="flex items-center gap-2">
              <div className="flex w-16 shrink-0 flex-col items-center gap-1">
                <div className="flex h-16 w-16 items-center justify-center overflow-hidden rounded-lg border bg-neutral-50">
                  {m.url && !brokenImages.has(m.url) ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={m.url}
                      alt={m.alt || "商品图片预览"}
                      className="h-full w-full object-cover"
                      onError={() => setBrokenImages((prev) => new Set(prev).add(m.url))}
                    />
                  ) : m.url ? (
                    <span className="px-1 text-center text-[10px] leading-tight text-red-500">加载失败</span>
                  ) : (
                    <span className="text-[10px] text-neutral-400">无图片</span>
                  )}
                </div>
                {i === 0 && <span className="text-[10px] text-neutral-400">主图</span>}
              </div>
              <input value={m.url} onChange={(e) => setMedia((all) => all.map((x, j) => (j === i ? { ...x, url: e.target.value } : x)))} placeholder="https://..." className="flex-1 rounded-lg border px-3 py-2 text-sm" />
              <input value={m.alt} onChange={(e) => setMedia((all) => all.map((x, j) => (j === i ? { ...x, alt: e.target.value } : x)))} placeholder="替代文本" className="w-40 rounded-lg border px-3 py-2 text-sm" />
              <button type="button" onClick={() => setMedia((all) => all.filter((_, j) => j !== i))} className="text-sm text-red-600">删除</button>
            </div>
          ))}
          {media.length === 0 && <p className="text-sm text-neutral-400">还没有图片。点「上传」或「手工添加 URL」加第一张。</p>}
        </div>
      </section>

      <section className="rounded-xl border bg-white p-4">
        <div className="flex items-center justify-between">
          <h2 className="font-medium">3 · 规格（如 尺寸 / 颜色）</h2>
          <button type="button" className="text-sm underline" onClick={() => setOptions((o) => [...o, { name: "", values: [""] }])}>添加规格</button>
        </div>
        <p className="mt-1 text-xs text-neutral-500">只有一个款式时跳过这一步，直接在下方价格表填默认规格。只有颜色/尺寸等多种款式时才加规格，加完点「生成规格组合」会自动生成价格行。</p>
        <div className="mt-3 space-y-3">
          {options.map((opt, i) => (
            <div key={i} className="flex flex-wrap items-center gap-2">
              <input value={opt.name} onChange={(e) => setOptions((all) => all.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} placeholder="名称，如 Size" className="w-32 rounded-lg border px-3 py-2 text-sm" />
              <input value={opt.values.join(", ")} onChange={(e) => setOptions((all) => all.map((x, j) => (j === i ? { ...x, values: e.target.value.split(",") } : x)))} placeholder="值，逗号分隔：S, M, L" className="flex-1 rounded-lg border px-3 py-2 text-sm" />
              <button type="button" onClick={() => setOptions((all) => all.filter((_, j) => j !== i))} className="text-sm text-red-600">删除</button>
            </div>
          ))}
          {options.length > 0 && (
            <button type="button" onClick={regenerateVariants} className="rounded-lg border px-3 py-1.5 text-sm">生成规格组合</button>
          )}
        </div>
      </section>

      <section className="rounded-xl border bg-white p-4">
        <div className="flex items-center justify-between">
          <h2 className="font-medium">4 · 价格与库存</h2>
          <button type="button" className="text-sm underline" onClick={() => setVariants((v) => [...v, { key: `v-${Date.now()}`, title: "Default", sku: "", optionValues: [], price: "", compareAt: "", weight: "0", inventory: "0" }])}>添加规格</button>
        </div>
        <p className="mt-1 text-xs text-neutral-500">价格<span className="text-red-600">*</span>必填（美元目标价）；SKU、划线价、重量选填。库存按件数填，售罄后会自动禁止下单。</p>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-neutral-500">
              <tr>
                <th className="py-2 pr-2">规格</th>
                <th className="py-2 pr-2">SKU</th>
                <th className="py-2 pr-2">价格<span className="text-red-600">*</span></th>
                <th className="py-2 pr-2">划线价</th>
                <th className="py-2 pr-2">重量(g)</th>
                <th className="py-2 pr-2">库存</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {variants.map((v, i) => (
                <tr key={v.key}>
                  <td className="py-1 pr-2"><input value={v.title} onChange={(e) => setVariants((all) => all.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)))} className="w-32 rounded border px-2 py-1" /></td>
                  <td className="py-1 pr-2"><input value={v.sku} onChange={(e) => setVariants((all) => all.map((x, j) => (j === i ? { ...x, sku: e.target.value } : x)))} className="w-24 rounded border px-2 py-1" /></td>
                  <td className="py-1 pr-2"><input value={v.price} placeholder="0.00" inputMode="decimal" onChange={(e) => setVariants((all) => all.map((x, j) => (j === i ? { ...x, price: e.target.value } : x)))} className="w-20 rounded border px-2 py-1" /></td>
                  <td className="py-1 pr-2"><input value={v.compareAt} onChange={(e) => setVariants((all) => all.map((x, j) => (j === i ? { ...x, compareAt: e.target.value } : x)))} className="w-20 rounded border px-2 py-1" /></td>
                  <td className="py-1 pr-2"><input value={v.weight} onChange={(e) => setVariants((all) => all.map((x, j) => (j === i ? { ...x, weight: e.target.value } : x)))} className="w-16 rounded border px-2 py-1" /></td>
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
        <summary className="cursor-pointer font-medium">5 · SEO（可选）</summary>
        <p className="mt-1 text-xs text-neutral-500">给搜索引擎看的标题和描述。不填时自动使用商品标题和描述，刚起步可以先跳过。</p>
        <div className="mt-3 grid gap-3">
          <LangField label="SEO 标题" value={seoTitle} onChange={setSeoTitle} />
          <LangField label="SEO 描述" value={seoDescription} onChange={setSeoDescription} multiline />
        </div>
      </details>

      <div>
        <button type="submit" disabled={pending} className="rounded-lg bg-neutral-900 px-6 py-2.5 text-sm text-white disabled:opacity-50">
          {pending ? "保存中..." : "保存商品"}
        </button>
        <p className="mt-2 text-xs text-neutral-400">保存后回到商品列表，可随时点开继续编辑；状态为草稿的商品不会出现在店面。</p>
      </div>
    </form>
  );
}

function LangField({ label, value, onChange, multiline, required }: { label: string; value: Localized; onChange: (v: Localized) => void; multiline?: boolean; required?: boolean }) {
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
              <textarea value={value[lang] ?? ""} onChange={(e) => onChange({ ...value, [lang]: e.target.value })} rows={3} className="w-full rounded-lg border px-3 py-2" />
            ) : (
              <input value={value[lang] ?? ""} onChange={(e) => onChange({ ...value, [lang]: e.target.value })} className="w-full rounded-lg border px-3 py-2" />
            )}
          </label>
        ))}
      </div>
    </div>
  );
}
