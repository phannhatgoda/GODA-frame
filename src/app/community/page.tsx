import Link from "next/link";
import { ArrowRight, Plus } from "lucide-react";
import { Logo } from "@/components/ui";
import { CommunitySection } from "@/components/home/CommunitySection";
import { getUser } from "@/lib/auth";
import { getCommunityFeed } from "@/lib/community";
import { getSite } from "@/lib/site";
import { getStarterTemplates } from "@/lib/starterTemplates";

export const metadata = {
  title: "Cộng đồng & Bảng xếp hạng — Khung Avatar & Thiệp mời đang hot",
  description: "Khám phá, tạo ảnh miễn phí từ hàng trăm mẫu khung avatar và thiệp mời do cộng đồng chia sẻ — xếp hạng theo Trend, Tuần và Tháng.",
};

export const dynamic = "force-dynamic";

export default async function CommunityPage() {
  const [user, site, feed, starters] = await Promise.all([
    getUser(),
    getSite(),
    getCommunityFeed({ sort: "trending", limit: 36 }),
    getStarterTemplates(),
  ]);

  const brand = {
    name: site.brand.name,
    logoUrl: site.brand.logoUrl,
    slogan: site.brand.slogan,
    showNameWithLogo: site.brand.showNameWithLogo,
  };

  return (
    <div className="min-h-dvh bg-canvas text-ink">
      <header className="sticky top-0 z-30 border-b border-line/80 bg-canvas/85 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex items-center gap-6">
            <Link href="/"><Logo brand={brand} /></Link>
            <nav className="hidden items-center gap-1 md:flex">
              <Link href="/" className="rounded-lg px-3 py-1.5 text-sm font-medium text-ink-2 transition hover:bg-ink/[0.045] hover:text-ink">Trang chủ</Link>
              <Link href="/community" className="rounded-lg bg-brand-50 px-3 py-1.5 text-sm font-semibold text-brand">Cộng đồng</Link>
              <Link href="/#pricing" className="rounded-lg px-3 py-1.5 text-sm font-medium text-ink-2 transition hover:bg-ink/[0.045] hover:text-ink">Bảng giá</Link>
            </nav>
          </div>
          <div className="flex items-center gap-2">
            {user ? (
              <Link
                href="/dashboard/new"
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-brand px-4 text-xs font-semibold text-white transition hover:bg-brand-600 sm:text-sm"
              >
                <Plus className="size-4" /> Tạo & chia sẻ khung
              </Link>
            ) : (
              <>
                <Link href="/login" className="inline-flex h-9 items-center rounded-xl px-3 text-sm font-medium text-ink-2 hover:text-ink">Đăng nhập</Link>
                <Link
                  href="/register"
                  className="inline-flex h-9 items-center gap-1 rounded-xl bg-ink px-4 text-xs font-semibold text-white transition hover:bg-ink-2 sm:text-sm"
                >
                  Tạo miễn phí <ArrowRight className="size-3.5" />
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <CommunitySection
        badge="Cộng đồng sáng tạo · Bảng xếp hạng trực tiếp"
        title="Khám phá & tạo ngay các khung hình đang Trend"
        subtitle="Mọi người dùng đều có thể chia sẻ khung avatar, thiệp mời sự kiện để cộng đồng cùng tạo ảnh và lan toả. Xếp hạng minh bạch theo lượt tạo thực tế."
        defaultSort="trending"
        limit={36}
        initialFeed={feed}
        starters={starters}
        fullPage
      />
    </div>
  );
}
