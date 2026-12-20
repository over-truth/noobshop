import Link from "next/link";
import { requireStore } from "@/lib/auth";
import { ImportForm } from "@/lib/admin/import-form";

export default async function ExportPage() {
  const { store } = await requireStore("export");
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">数据导出</h1>
      <p className="max-w-2xl text-sm text-neutral-500">
        数据主权承诺：你可以随时导出店铺的全部数据，包括商品、订单、客户邮箱、主题、运费与营销设置。导出不包含支付密钥等机密信息。
      </p>
      <div className="flex flex-wrap gap-3">
        <Link href="/admin/settings/export/download?format=json" className="rounded-lg bg-neutral-900 px-5 py-2.5 text-sm text-white">
          全量导出 JSON
        </Link>
        <Link href="/admin/settings/export/download?format=csv" className="rounded-lg border px-5 py-2.5 text-sm">
          订单 CSV
        </Link>
        <Link href="/admin/settings/export/static" className="rounded-lg border px-5 py-2.5 text-sm">
          店面静态站点（ZIP）
        </Link>
      </div>
      <p className="text-xs text-neutral-400">店铺：{store.name}（{store.slug}）· 媒体文件以 URL 引用，可自行迁移到你的存储。</p>
      <section className="pt-4">
        <h2 className="text-lg font-medium">迁移到其他部署</h2>
        <p className="mt-1 mb-3 max-w-2xl text-sm text-neutral-500">
          用上面的 JSON 导出文件可以导入到另一个 noobshop 部署（自托管或其他服务器），实现后台迁移。
        </p>
        <ImportForm />
      </section>
    </div>
  );
}
