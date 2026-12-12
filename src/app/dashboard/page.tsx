import Link from "next/link";
import { Plus, Sparkles } from "lucide-react";
import { PageHeader } from "@/components/Shell";
import { CampaignCard } from "@/components/CampaignCard";
import { Stat, TrendChart } from "@/components/charts";
import { requireUser } from "@/lib/auth";
import { listCampaigns } from "@/lib/campaigns";
import { getStats } from "@/lib/stats";

export const metadata = { title: "Tổng quan" };

export default async function Page() {
  const u = await requireUser();
  const campaigns = await listCampaigns(u.id);
  const stats = await getStats(campaigns.map((c) => c.id), 30);
  const live = campaigns.filter((c) => c.status === "published").length;

  return (
    <>
      <PageHeader
        title={`Xin chào, ${u.name.split(" ").pop()}`}
        desc={`${campaigns.length}/${u.perms.maxCampaigns} chiến dịch · ${live} đang chạy`}
        actions={
          <Link
            href="/dashboard/new"
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-brand px-4 text-sm font-medium text-white shadow-[0_1px_1px_rgb(0_0_0/.08),0_8px_20px_-8px_color-mix(in_oklab,var(--color-brand)_65%,transparent)] transition hover:bg-brand-600 active:scale-[.985]"
          >
            <Plus className="size-4" /> Tạo chiến dịch
          </Link>
        }
      />

      {campaigns.length === 0 ? (
        <div className="relative animate-in rounded-[24px] border border-dashed border-line bg-white p-12 text-center shadow-soft">
          <span aria-hidden className="pointer-events-none absolute left-4 top-4 size-3.5 border-l-[1.5px] border-t-[1.5px] border-ink/20" />
          <span aria-hidden className="pointer-events-none absolute right-4 top-4 size-3.5 border-r-[1.5px] border-t-[1.5px] border-ink/20" />
          <span aria-hidden className="pointer-events-none absolute bottom-4 left-4 size-3.5 border-b-[1.5px] border-l-[1.5px] border-ink/20" />
          <span aria-hidden className="pointer-events-none absolute bottom-4 right-4 size-3.5 border-b-[1.5px] border-r-[1.5px] border-ink/20" />
          <div className="mx-auto grid size-12 place-items-center rounded-xl border border-line bg-canvas text-brand"><Sparkles className="size-5" /></div>
          <h2 className="mt-4 text-xl font-semibold tracking-[-0.015em] text-ink">Bắt đầu chiến dịch đầu tiên</h2>
          <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-ink-3">Tải frame avatar hoặc thiệp mời lên, chọn giao diện và gửi link cho mọi người. Mất khoảng 5 phút.</p>
          <Link href="/dashboard/new" className="mt-6 inline-flex h-11 items-center gap-2 rounded-xl bg-ink px-5 text-sm font-medium text-white transition hover:bg-ink-2">
            <Plus className="size-4" /> Tạo chiến dịch
          </Link>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Stat label="Khách truy cập" value={stats.visitors} sub="Người dùng duy nhất" />
            <Stat label="Ảnh đã tạo" value={stats.totals.download} accent sub={`${stats.creators.toLocaleString("vi-VN")} người tạo`} />
            <Stat label="Tỉ lệ chuyển đổi" value={`${(stats.conversion * 100).toFixed(1)}%`} sub="Người tạo / truy cập" />
            <Stat label="Lượt dùng AI" value={stats.totals.ai_face + stats.totals.ai_bg + stats.totals.caption} sub="Căn mặt, tách nền, caption" />
          </div>
          <div className="mt-4 rounded-2xl border border-line bg-white p-5 shadow-soft">
            <div className="mb-2 font-semibold">30 ngày gần nhất</div>
            <TrendChart data={stats.daily} />
          </div>
          <h2 className="mb-3 mt-8 text-lg font-semibold">Chiến dịch của bạn</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {campaigns.map((c) => (
              <CampaignCard key={c.id} c={c} views={stats.perCampaign[c.id]?.view || 0} downloads={stats.perCampaign[c.id]?.download || 0} />
            ))}
          </div>
        </>
      )}
    </>
  );
}
