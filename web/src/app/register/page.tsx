import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { AuthForm } from "@/lib/admin/auth-form";

export default async function RegisterPage() {
  const user = await getCurrentUser();
  if (user) redirect("/admin");
  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-4 py-12">
      <Link href="/" className="text-2xl font-semibold">noobshop</Link>
      <p className="mt-2 text-sm text-neutral-500">几分钟开一家真正属于你的独立站。</p>
      <div className="mt-8 rounded-xl border bg-white p-6">
        <AuthForm mode="register" />
      </div>
      <p className="mt-4 text-center text-sm text-neutral-500">
        已有账号？<Link href="/login" className="underline">登录</Link>
      </p>
    </div>
  );
}
