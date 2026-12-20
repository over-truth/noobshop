import { requireStore } from "@/lib/auth";
import { decryptedStoreKeys } from "@/lib/store-settings";
import { StripeSettingsForm } from "@/lib/admin/stripe-form";
import { disconnectStripeAction } from "@/app/admin/actions/auth-store";

export default async function PaymentsPage() {
  const { store } = await requireStore("settings");
  const keys = decryptedStoreKeys(store);
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">支付（Stripe）</h1>
      <p className="max-w-2xl text-sm text-neutral-500">
        商家自带的 Stripe 密钥：买家付款直接进入你的 Stripe 账户，noobshop 不经手资金。密钥加密存储，界面只显示掩码。
        {keys.secret ? (
          <span className="ml-1 text-green-700">已连接（{store.stripeMode === "live" ? "Live" : "Test"} 模式，{keys.publishable?.slice(0, 8)}…）。</span>
        ) : (
          <span className="ml-1 text-amber-700">尚未连接，结账会运行在模拟测试模式。</span>
        )}
      </p>
      <StripeSettingsForm />
      {keys.secret && (
        <form action={disconnectStripeAction} className="max-w-xl rounded-xl border bg-white p-4">
          <p className="text-sm text-neutral-600">断开后买家将无法完成真实支付（结账回到模拟模式）。</p>
          <button className="mt-2 rounded-lg border border-red-600 px-4 py-2 text-sm text-red-600">断开 Stripe</button>
        </form>
      )}
    </div>
  );
}
