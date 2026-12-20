import { requireStore } from "@/lib/auth";
import { updatePlanAction } from "@/app/admin/actions/auth-store";

const PLANS = [
  { id: "starter", name: "Starter", price: 29, orders: 500, features: ["1 个店铺", "基础主题组件", "折扣码/订阅/弹窗", "订单导出"] },
  { id: "growth", name: "Growth", price: 79, orders: 2000, features: ["全部 Starter", "弃单挽回", "多语言/多币种", "开放 API + Webhook", "团队角色"] },
  { id: "scale", name: "Scale", price: 199, orders: 5000, features: ["全部 Growth", "优先支持", "主题开发者工具", "自定义域名数量不限"] },
];

export async function PlanCards() {
  const { store } = await requireStore("settings");
  const trialLeft = store.trialEndsAt ? Math.max(0, Math.ceil((store.trialEndsAt.getTime() - Date.now()) / 86_400_000)) : null;
  return (
    <div className="space-y-4">
      <p className="text-sm text-neutral-500">
        当前套餐：<strong>{store.plan}</strong> · 订阅状态：{store.subscriptionStatus}
        {trialLeft !== null && store.subscriptionStatus === "trialing" ? ` · 试用还剩 ${trialLeft} 天` : ""} · 本店累计订单 {store.orderCount}
      </p>
      <div className="grid gap-4 md:grid-cols-3">
        {PLANS.map((p) => (
          <div key={p.id} className={`rounded-xl border bg-white p-5 ${store.plan === p.id ? "border-neutral-900" : ""}`}>
            <p className="font-semibold">{p.name}</p>
            <p className="mt-1 text-2xl font-bold">${p.price}<span className="text-sm font-normal text-neutral-400">/月</span></p>
            <p className="mt-1 text-xs text-neutral-500">最多 {p.orders.toLocaleString()} 单/月</p>
            <ul className="mt-3 space-y-1 text-sm text-neutral-600">
              {p.features.map((f) => (
                <li key={f}>· {f}</li>
              ))}
            </ul>
            <form action={updatePlanAction} className="mt-4">
              <input type="hidden" name="plan" value={p.id} />
              <button
                disabled={store.plan === p.id}
                className="w-full rounded-lg border px-4 py-2 text-sm disabled:bg-neutral-100 disabled:text-neutral-400"
              >
                {store.plan === p.id ? "当前套餐" : "切换到该套餐（订阅支付待接入 Stripe）"}
              </button>
            </form>
          </div>
        ))}
      </div>
      <p className="text-xs text-neutral-400">
        说明：套餐变更会在接入 Stripe 订阅后触发真实扣款；MVP 中仅在本地记录所选套餐。超过订单量上限时提示升级。
      </p>
    </div>
  );
}
