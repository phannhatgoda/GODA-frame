import Link from "next/link";
import { Suspense } from "react";
import { Lock, Sparkles } from "lucide-react";
import { AuthForm } from "@/components/AuthForm";
import { getAccess } from "@/lib/site";
import { getPlans } from "@/lib/plans";
import { getTurnstilePublic } from "@/lib/turnstile";
export const metadata = { title: "Đăng ký" };
export const dynamic = "force-dynamic";
export default async function Page() {
  const [access, turnstile, plans] = await Promise.all([getAccess(), getTurnstilePublic(), getPlans()]);
  if (access.signupMode === "closed")
    return (
      <div className="animate-in">
        <span className="grid size-12 place-items-center rounded-2xl bg-brand-50 text-brand"><Lock className="size-6" /></span>
        <h1 className="mt-5 text-3xl font-bold tracking-tight">Đăng ký đang tạm đóng</h1>
        <p className="mt-2 whitespace-pre-line text-ink-3">{access.message}</p>
        <Link href="/login" className="mt-8 inline-flex h-12 items-center rounded-xl bg-ink px-6 font-medium text-white">Đăng nhập</Link>
      </div>
    );
  const trialPlanName = access.trialEnabled
    ? plans.find((p) => p.id === access.trialPlan)?.name || access.trialPlan
    : null;
  return (
    <div className="animate-in">
      <h1 className="text-3xl font-bold tracking-tight">Tạo tài khoản</h1>
      <p className="mb-4 mt-2 text-ink-3">
        {access.signupMode === "approval"
          ? "Gửi thông tin đăng ký — quản trị viên sẽ duyệt và kích hoạt cho bạn."
          : "Miễn phí bắt đầu ngay. Không cần thẻ thanh toán."}
      </p>
      {trialPlanName && (
        <div className="mb-6 inline-flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs font-medium text-amber-800">
          <Sparkles className="size-3.5 text-amber-600" />
          Tặng dùng thử gói <strong>{trialPlanName}</strong> trong <strong>{access.trialDays} ngày</strong>
          {access.signupMode === "approval" ? " ngay khi được duyệt" : ""}.
        </div>
      )}
      <Suspense><AuthForm mode="register" turnstileSiteKey={turnstile.enabled ? turnstile.siteKey : ""} /></Suspense>
    </div>
  );
}
