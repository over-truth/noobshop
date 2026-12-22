// Platform subscription plans (see docs §3). Shared by the billing page
// and checkout enforcement so the displayed limits match the enforced ones.

export const PLANS = [
  { id: "starter", name: "Starter", price: 29, orders: 500, features: ["1 个店铺", "基础主题组件", "折扣码/订阅/弹窗", "订单导出"] },
  { id: "growth", name: "Growth", price: 79, orders: 2000, features: ["全部 Starter", "弃单挽回", "多语言/多币种", "开放 API + Webhook", "团队角色"] },
  { id: "scale", name: "Scale", price: 199, orders: 5000, features: ["全部 Growth", "优先支持", "主题开发者工具", "自定义域名数量不限"] },
] as const;

export type PlanId = (typeof PLANS)[number]["id"];

export function planById(id: string | null | undefined) {
  return PLANS.find((p) => p.id === id) ?? PLANS[0];
}

/** Orders allowed per calendar month on this plan. */
export function monthlyOrderLimit(planId: string | null | undefined): number {
  return planById(planId).orders;
}

export type PlanGateInput = {
  plan: string;
  subscriptionStatus: string;
  trialEndsAt: Date | null;
  monthlyOrders: number;
  now?: Date;
};

/**
 * Returns a storefront-facing error when the store may not accept new
 * orders (trial expired, or monthly plan limit reached), else null.
 */
export function planAcceptsOrders(input: PlanGateInput): string | null {
  const now = input.now ?? new Date();
  if (input.subscriptionStatus === "trialing" && input.trialEndsAt && input.trialEndsAt < now) {
    return "This store is not accepting new orders right now. Please check back soon.";
  }
  if (input.monthlyOrders >= monthlyOrderLimit(input.plan)) {
    return "This store has reached its order limit for this month and is not accepting new orders right now.";
  }
  return null;
}
