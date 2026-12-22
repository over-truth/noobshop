import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { AuthForm } from "@/lib/admin/auth-form";

export default async function LoginPage() {
  const user = await getCurrentUser();
  if (user) redirect("/admin");
  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-4 py-12">
      <Link href="/" className="text-2xl font-semibold">noobshop</Link>
      <p className="mt-2 text-sm text-neutral-500">商家主权：你的店铺、数据与 API 都属于你。</p>
      <div className="mt-8 rounded-xl border bg-white p-6">
        <AuthForm mode="login" />
      </div>
      <p className="mt-4 text-center text-sm text-neutral-500">
        还没有账号？<Link href="/register" className="underline">注册开店</Link>
        {" · "}
        <Link href="/forgot-password" className="underline">忘记密码</Link>
      </p>
    </div>
  );
}
