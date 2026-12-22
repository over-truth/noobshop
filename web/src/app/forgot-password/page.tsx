import Link from "next/link";
import { ForgotPasswordForm } from "@/lib/admin/password-reset-forms";

export default function ForgotPasswordPage() {
  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-4 py-12">
      <Link href="/" className="text-2xl font-semibold">noobshop</Link>
      <p className="mt-2 text-sm text-neutral-500">输入注册邮箱，我们会发送一封密码重置邮件。</p>
      <div className="mt-8 rounded-xl border bg-white p-6">
        <ForgotPasswordForm />
      </div>
      <p className="mt-4 text-center text-sm text-neutral-500">
        想起来了？<Link href="/login" className="underline">返回登录</Link>
      </p>
    </div>
  );
}
