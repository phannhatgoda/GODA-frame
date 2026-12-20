import { Suspense } from "react";
import { AuthForm } from "@/components/AuthForm";
import { getAccess, getSite } from "@/lib/site";
import { getTurnstilePublic } from "@/lib/turnstile";
export const metadata = { title: "Đăng nhập" };
export const dynamic = "force-dynamic";
export default async function Page() {
  const [access, site, turnstile] = await Promise.all([getAccess(), getSite(), getTurnstilePublic()]);
  return (
    <div className="animate-in">
      <h1 className="text-3xl font-bold tracking-tight">{site.login.heading || "Chào mừng trở lại"}</h1>
      <p className="mb-8 mt-2 text-ink-3">{site.login.subheading || "Đăng nhập để quản lý frame và thiệp mời của bạn."}</p>
      <Suspense><AuthForm mode="login" signupOpen={access.allowSignup} turnstileSiteKey={turnstile.enabled ? turnstile.siteKey : ""} /></Suspense>
    </div>
  );
}
