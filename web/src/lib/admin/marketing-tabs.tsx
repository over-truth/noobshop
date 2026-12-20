import Link from "next/link";

const TABS = [
  { key: "discounts", href: "/admin/marketing/discounts", label: "折扣码" },
  { key: "subscribers", href: "/admin/marketing/subscribers", label: "订阅者" },
  { key: "popups", href: "/admin/marketing/popups", label: "弹窗" },
];

export function MarketingTabs({ current }: { current: string }) {
  return (
    <nav className="flex gap-1 border-b text-sm">
      {TABS.map((t) => (
        <Link
          key={t.key}
          href={t.href}
          className={`-mb-px border-b-2 px-4 py-2 ${current === t.key ? "border-neutral-900 font-medium" : "border-transparent text-neutral-500 hover:text-neutral-900"}`}
        >
          {t.label}
        </Link>
      ))}
    </nav>
  );
}
