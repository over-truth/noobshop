import Link from "next/link";
import { redirect } from "next/navigation";
import { getActiveStore, membershipsForUser, getCurrentUser, ROLE_LABELS } from "@/lib/auth";
import { logoutAction } from "@/app/admin/actions/auth-store";
import { StoreSwitcher } from "@/lib/admin/nav";

const NAV = [
  { href: "/admin", label: "概览" },
  { href: "/admin/products", label: "商品" },
  { href: "/admin/orders", label: "订单" },
  { href: "/admin/customers", label: "客户" },
  { href: "/admin/marketing/discounts", label: "营销" },
  { href: "/admin/theme", label: "主题" },
  { href: "/admin/settings", label: "设置" },
  { href: "/admin/billing", label: "套餐" },
];

export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  const user = await getCurrentUser();
  const active = await getActiveStore();
  if (!user) redirect("/login");
  if (!active) redirect("/login");
  const memberships = await membershipsForUser(user.id);
  return (
    <div className="flex min-h-screen bg-neutral-50">
      <aside className="hidden w-56 shrink-0 flex-col border-r bg-white md:flex">
        <div className="border-b px-4 py-4">
          <Link href="/admin" className="text-lg font-semibold">noobshop</Link>
          <p className="mt-1 truncate text-xs text-neutral-500">{active.store.name}</p>
        </div>
        <nav className="flex-1 space-y-1 p-2">
          {NAV.map((item) => (
            <Link key={item.href} href={item.href} className="block rounded-md px-3 py-2 text-sm text-neutral-700 hover:bg-neutral-100">
              {item.label}
            </Link>
          ))}
          {active.role === "owner" && (
            <Link href="/admin/settings/staff" className="block rounded-md px-3 py-2 text-sm text-neutral-700 hover:bg-neutral-100">
              团队
            </Link>
          )}
        </nav>
        <div className="border-t p-3 text-xs text-neutral-500">
          <p className="truncate">{user.email}</p>
          <p className="mt-0.5">{ROLE_LABELS[active.role]}</p>
          <div className="mt-2 flex items-center justify-between gap-2">
            {memberships.length > 1 ? <StoreSwitcher memberships={memberships.map((m) => ({ id: m.store.id, name: m.store.name }))} /> : <span />}
            <form action={logoutAction}>
              <button type="submit" className="underline">退出</button>
            </form>
          </div>
        </div>
      </aside>
      <div className="min-w-0 flex-1">
        <header className="flex items-center justify-between border-b bg-white px-4 py-3 md:hidden">
          <Link href="/admin" className="font-semibold">noobshop</Link>
          <div className="flex items-center gap-3 text-xs">
            {memberships.length > 1 && <StoreSwitcher memberships={memberships.map((m) => ({ id: m.store.id, name: m.store.name }))} />}
            <form action={logoutAction}><button className="underline">退出</button></form>
          </div>
        </header>
        <main className="p-4 md:p-8">{children}</main>
      </div>
    </div>
  );
}
