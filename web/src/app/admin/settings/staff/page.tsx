import { eq } from "drizzle-orm";
import { requireStore, ROLE_LABELS, type StoreRole } from "@/lib/auth";
import { withStore } from "@/lib/tenant";
import * as schema from "@/lib/db/schema";
import { getDb } from "@/lib/db/client";
import { removeStaffAction, changeRoleAction } from "@/app/admin/actions/auth-store";
import { InviteStaffForm } from "@/lib/admin/staff-form";

export default async function StaffPage() {
  const { store, role } = await requireStore("settings");
  const members = await withStore(store.id, async (tx) => {
    const rows = await tx.select().from(schema.memberships).where(eq(schema.memberships.storeId, store.id));
    const db = await getDb();
    const users = await db.select().from(schema.users);
    return rows.map((m) => ({ ...m, email: users.find((u) => u.id === m.userId)?.email ?? m.userId, name: users.find((u) => u.id === m.userId)?.name }));
  });
  const isOwner = role === "owner";
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">团队</h1>
      <p className="text-sm text-neutral-500">角色权限：店主全部权限；运营可管理商品、订单、主题与营销；客服只能查看订单、写备注与退款。</p>
      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="overflow-hidden rounded-xl border bg-white">
          <table className="w-full text-sm">
            <thead className="border-b bg-neutral-50 text-left text-xs text-neutral-500">
              <tr><th className="px-4 py-3">成员</th><th className="px-4 py-3">角色</th><th /></tr>
            </thead>
            <tbody className="divide-y">
              {members.map((m) => (
                <tr key={m.id}>
                  <td className="px-4 py-3">
                    <p>{m.email}</p>
                    {m.name && <p className="text-xs text-neutral-400">{m.name}</p>}
                  </td>
                  <td className="px-4 py-3">
                    {isOwner ? (
                      <form action={changeRoleAction} className="flex items-center gap-2">
                        <input type="hidden" name="userId" value={m.userId} />
                        <select name="role" defaultValue={m.role} className="rounded border px-2 py-1 text-xs">
                          {(["owner", "staff", "support"] as StoreRole[]).map((r) => (
                            <option key={r} value={r}>{ROLE_LABELS[r]}</option>
                          ))}
                        </select>
                        <button className="text-xs underline">更新</button>
                      </form>
                    ) : (
                      ROLE_LABELS[m.role as StoreRole] ?? m.role
                    )}
                  </td>
                  <td className="px-4 py-3 text-right">
                    {isOwner && (
                      <form action={removeStaffAction}>
                        <input type="hidden" name="userId" value={m.userId} />
                        <button className="text-xs text-red-600 underline">移除</button>
                      </form>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {isOwner && <InviteStaffForm />}
      </div>
    </div>
  );
}
