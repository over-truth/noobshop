import Link from "next/link";
import { ResetPasswordForm } from "@/lib/admin/password-reset-forms";

export default async function ResetPasswordPage({ searchParams }: PageProps<"/reset-password">) {
  const sp = await searchParams;
  const token = typeof sp.token === "string" ? sp.token : "";
  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-4 py-12">
      <Link href="/" className="text-2xl font-semibold">noobshop</Link>
      <p className="mt-2 text-sm text-neutral-500">设置新密码后，请用新密码重新登录。</p>
      <div className="mt-8 rounded-xl border bg-white p-6">
        {token ? (
          <ResetPasswordForm token={token} />
        ) : (
          <p className="text-sm text-red-600">
            链接缺少 token，请从重置邮件里的链接打开，或<Link href="/forgot-password" className="underline">重新申请</Link>。
          </p>
        )}
      </div>
    </div>
  );
}
