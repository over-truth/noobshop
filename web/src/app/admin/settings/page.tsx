import Link from "next/link";
import { requireStore } from "@/lib/auth";

export default async function SettingsPage() {
  const { store, role } = await requireStore("settings");
  const links = [
    { href: "/admin/settings/store", label: "店铺信息", desc: "名称、描述、币种、语言、联系邮箱" },
    { href: "/admin/settings/payments", label: "支付（Stripe）", desc: "商家自带的 Stripe 密钥，加密存储" },
    { href: "/admin/settings/shipping", label: "运费", desc: "按国家、重量、金额的运费规则" },
    { href: "/admin/settings/taxes", label: "税费", desc: "含税价与默认税率" },
    { href: "/admin/settings/currencies", label: "币种与汇率", desc: "店面多币种展示的汇率表" },
    { href: "/admin/settings/domains", label: "域名", desc: "自定义域名与 DNS 验证" },
    { href: "/admin/settings/staff", label: "团队", desc: "店主 / 运营 / 客服角色" },
    { href: "/admin/settings/api", label: "API 与 Webhook", desc: "开放 API 密钥与事件推送" },
    { href: "/admin/settings/export", label: "数据导出", desc: "全量导出你的店铺数据（主权承诺）" },
    { href: "/admin/settings/danger", label: "危险操作", desc: "删除店铺" },
  ];
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">设置</h1>
      <p className="text-sm text-neutral-500">当前店铺：{store.name} · 你的角色：{role === "owner" ? "店主" : role === "staff" ? "运营" : "客服"}</p>
      <div className="grid gap-3 sm:grid-cols-2">
        {links.map((l) => (
          <Link key={l.href} href={l.href} className="rounded-xl border bg-white p-4 hover:border-neutral-400">
            <p className="font-medium">{l.label}</p>
            <p className="mt-1 text-xs text-neutral-500">{l.desc}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
