import { requireStore } from "@/lib/auth";
import { deleteStoreAction } from "@/app/admin/actions/danger";

export default async function DangerZonePage() {
  const { store, role } = await requireStore("settings");
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold text-red-700">危险操作</h1>
      <div className="max-w-xl space-y-3 rounded-xl border border-red-200 bg-white p-4">
        <h2 className="font-medium">删除店铺「{store.name}」</h2>
        <p className="text-sm text-neutral-600">此操作会永久删除店铺及其全部数据，无法恢复。建议先导出数据。</p>
        {role === "owner" ? (
          <form action={deleteStoreAction}>
            <input type="hidden" name="storeId" value={store.id} />
            <label className="mb-2 block text-sm">
              输入店铺 slug <code className="rounded bg-neutral-100 px-1">{store.slug}</code> 以确认：
              <input name="confirm" required className="mt-1 w-full rounded border px-3 py-2" />
            </label>
            <button className="rounded-lg bg-red-600 px-4 py-2 text-sm text-white">永久删除店铺</button>
          </form>
        ) : (
          <p className="text-sm text-neutral-500">只有店主可以删除店铺。</p>
        )}
      </div>
    </div>
  );
}
