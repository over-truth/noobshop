import Link from "next/link";
import { eq } from "drizzle-orm";
import * as schema from "@/lib/db/schema";
import { requireStore } from "@/lib/auth";
import { withStore } from "@/lib/tenant";
import { deletePageAction } from "@/app/admin/actions/catalog";
import { CreatePageForm } from "@/lib/admin/create-page-form";
import { ThemePreviewCard } from "@/lib/admin/theme-preview";
import { OFFICIAL_THEMES } from "@/lib/theme/official";

const KIND_LABELS: Record<string, string> = {
  home: "首页",
  product: "商品页",
  collection: "集合页",
  page: "内容页",
  cart: "购物车",
  checkout: "结账页",
  thanks: "感谢页",
  "404": "404 页",
};

export default async function ThemePage() {
  const { store } = await requireStore("theme");
  const data = await withStore(store.id, async (tx) => {
    const pages = await tx.select().from(schema.pages).orderBy(schema.pages.createdAt);
    const themes = await tx.select().from(schema.themes).where(eq(schema.themes.storeId, store.id));
    return { pages, themes };
  });
  const installed = data.themes.find((t) => t.status === "installed") ?? data.themes[0];
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">主题</h1>
        <p className="mt-1 text-sm text-neutral-500">
          当前主题：{installed?.name ?? "默认"} · 区块化编辑器，每个页面由组件区块组成。
        </p>
      </div>
      <div className="overflow-hidden rounded-xl border bg-white">
        <table className="w-full text-sm">
          <thead className="border-b bg-neutral-50 text-left text-xs text-neutral-500">
            <tr>
              <th className="px-4 py-3">页面</th>
              <th className="px-4 py-3">类型</th>
              <th className="px-4 py-3">区块数</th>
              <th className="px-4 py-3">状态</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y">
            {data.pages.map((p) => {
              const title = p.title as Record<string, string>;
              const sections = p.sections as unknown[];
              return (
                <tr key={p.id} className="hover:bg-neutral-50">
                  <td className="px-4 py-3">
                    <Link href={`/admin/theme/${p.id}`} className="font-medium hover:underline">
                      {title.zh || title.en || KIND_LABELS[p.kind] || p.kind}
                    </Link>
                    {p.handle && <span className="ml-2 text-xs text-neutral-400">/{p.handle}</span>}
                  </td>
                  <td className="px-4 py-3">{KIND_LABELS[p.kind] ?? p.kind}</td>
                  <td className="px-4 py-3">{sections.length}</td>
                  <td className="px-4 py-3 text-xs">{p.published ? <span className="text-green-700">已发布</span> : <span className="text-neutral-400">草稿</span>}</td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex justify-end gap-3 text-xs">
                      <Link href={`/admin/theme/${p.id}`} className="underline">编辑</Link>
                      {p.kind === "page" && (
                        <form action={deletePageAction}>
                          <input type="hidden" name="id" value={p.id} />
                          <button className="text-red-600 underline">删除</button>
                        </form>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <CreatePageForm />
      <section className="space-y-3">
        <div>
          <h2 className="text-lg font-medium">官方主题</h2>
          <p className="mt-1 text-sm text-neutral-500">
            每套主题都有独立的布局（Hero 样式）、卡片样式与配色，上方预览区是按该主题真实渲染的效果。切换后立即应用到首页，之后仍可在编辑器里逐区块调整。
          </p>
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          {OFFICIAL_THEMES.map((theme) => (
            <ThemePreviewCard key={theme.key} theme={theme} installed={installed?.name === theme.name} />
          ))}
        </div>
      </section>
    </div>
  );
}
