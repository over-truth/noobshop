import Link from "next/link";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import * as schema from "@/lib/db/schema";
import { requireStore } from "@/lib/auth";
import { withStore } from "@/lib/tenant";
import { ThemeEditor } from "@/lib/admin/theme-editor";
import type { ThemeSection } from "@/lib/theme/sections";

export default async function EditThemePage({ params }: PageProps<"/admin/theme/[pageId]">) {
  const { pageId } = await params;
  const { store } = await requireStore("theme");
  const page = await withStore(store.id, async (tx) => {
    const [row] = await tx.select().from(schema.pages).where(eq(schema.pages.id, pageId)).limit(1);
    return row;
  });
  if (!page) notFound();
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">主题编辑器</h1>
        <Link href="/admin/theme" className="text-sm underline">返回</Link>
      </div>
      <ThemeEditor
        pageId={page.id}
        initialSections={(page.sections as ThemeSection[]) ?? []}
        title={page.title as Record<string, string>}
        published={page.published}
      />
    </div>
  );
}
