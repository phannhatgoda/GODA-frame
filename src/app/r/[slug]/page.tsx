import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, BarChart3, Lock, Radio } from "lucide-react";
import { getCampaignBySlug } from "@/lib/campaigns";
import { getStats } from "@/lib/stats";
import { BarList, HourBars, Stat, TrendChart } from "@/components/charts";
import { statusBadge } from "@/components/CampaignCard";
import { Logo } from "@/components/ui";

export const dynamic = "force-dynamic";

type P = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const c = await getCampaignBySlug((await params).slug);
  if (!c) return { title: "Báo cáo chiến dịch" };
  return {
    title: `Báo cáo đo lường · ${c.title}`,
    description: `Thống kê hiệu quả lan toả theo thời gian thực của chiến dịch ${c.title}.`,
  };
}

export default async function Page({ params }: P) {
  const c = await getCampaignBySlug((await params).slug);
  if (!c) notFound();

  if (!c.config.publicStats) {
    return (
      <div className="min-h-dvh bg-canvas px-4 py-16 text-ink">
        <div className="mx-auto max-w-md rounded-3xl border border-line bg-white p-8 text-center shadow-soft">
          <div className="mx-auto grid size-12 place-items-center rounded-2xl bg-brand-50 text-brand">
            <Lock className="size-5" />
          </div>
          <h1 className="mt-4 text-xl font-bold">Báo cáo chưa được công khai</h1>
          <p className="mt-2 text-sm text-ink-3">
            Ban tổ chức chiến dịch <strong>{c.title}</strong> hiện chưa bật chế độ xem công khai cho dashboard đo lường này.
          </p>
          <div className="mt-6 flex justify-center gap-2">
            <Link href={`/f/${c.slug}`} className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-ink px-4 text-sm font-medium text-white">
              Mở trang chiến dịch <ArrowRight className="size-4" />
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const s = await getStats([c.id], 30);
  const t = s.totals;
  const funnel = [
    { label: "Truy cập trang", value: s.visitors },
    { label: "Tải ảnh lên", value: t.upload },
    { label: "Tải thành phẩm về", value: t.download },
    { label: "Chia sẻ", value: t.share },
  ];
  const fmax = Math.max(1, ...funnel.map((f) => f.value));

  return (
    <div className="min-h-dvh bg-canvas text-ink">
      <header className="sticky top-0 z-20 border-b border-line bg-white/85 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <Link href="/">
            <Logo />
          </Link>
          <div className="flex items-center gap-2">
            <span className="hidden items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700 sm:inline-flex">
              <Radio className="size-3.5 animate-pulse" /> Báo cáo thời gian thực
            </span>
            <Link
              href={`/f/${c.slug}?src=report`}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-ink px-3.5 text-xs font-medium text-white transition hover:bg-ink-2 sm:text-sm"
            >
              Trải nghiệm chiến dịch <ArrowRight className="size-3.5" />
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-3 animate-in">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand">
              <BarChart3 className="size-3.5" /> Dashboard đo lường hiệu quả chiến dịch
            </div>
            <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">{c.title}</h1>
            <div className="mt-1.5 flex flex-wrap items-center gap-2 text-sm text-ink-3">
              {statusBadge(c.status)}
              <span>/f/{c.slug}</span>
              <span>·</span>
              <span>Dữ liệu 30 ngày gần nhất</span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Stat label="Khách truy cập" value={s.visitors} sub={`${t.view.toLocaleString("vi-VN")} lượt xem`} />
          <Stat label="Ảnh đã tạo" value={t.download} accent sub={`${s.creators.toLocaleString("vi-VN")} người tạo`} />
          <Stat label="Tỉ lệ chuyển đổi" value={`${(s.conversion * 100).toFixed(1)}%`} sub="Người tạo / truy cập" />
          <Stat label="Lượt chia sẻ" value={t.share} sub={`${t.caption} lần dùng AI caption`} />
        </div>

        <div className="mt-4 grid gap-4 lg:grid-cols-3">
          <div className="rounded-2xl border border-line bg-white p-5 shadow-soft lg:col-span-2">
            <div className="mb-2 font-semibold">Xu hướng 30 ngày gần nhất</div>
            <TrendChart data={s.daily} />
          </div>
          <div className="rounded-2xl border border-line bg-white p-5 shadow-soft">
            <div className="mb-4 font-semibold">Phễu chuyển đổi</div>
            <ul className="space-y-3">
              {funnel.map((f, i) => (
                <li key={f.label}>
                  <div className="mb-1 flex justify-between text-[13px]">
                    <span className="text-ink-2">{f.label}</span>
                    <b className="tabular-nums">{f.value.toLocaleString("vi-VN")}</b>
                  </div>
                  <div className="h-7 rounded-lg bg-stone-100">
                    <div
                      className="h-7 rounded-lg"
                      style={{ width: `${Math.max(2, (f.value / fmax) * 100)}%`, background: "var(--color-brand)", opacity: 1 - i * 0.18 }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="mt-4 grid gap-4 lg:grid-cols-3">
          <div className="rounded-2xl border border-line bg-white p-5 shadow-soft">
            <div className="mb-4 font-semibold">Nguồn truy cập</div>
            <BarList items={s.sources} />
          </div>
          <div className="rounded-2xl border border-line bg-white p-5 shadow-soft">
            <div className="mb-4 font-semibold">Thiết bị</div>
            <BarList items={s.devices} />
          </div>
          <div className="rounded-2xl border border-line bg-white p-5 shadow-soft">
            <div className="mb-4 font-semibold">Giờ tạo ảnh nhiều nhất</div>
            <HourBars hours={s.hours} />
          </div>
        </div>

        <div className="mt-4 rounded-2xl border border-line bg-white p-5 shadow-soft">
          <div className="mb-4 font-semibold">Mức độ sử dụng tính năng AI</div>
          <BarList
            items={[
              { label: "AI căn khuôn mặt", value: t.ai_face },
              { label: "AI tách / thay nền", value: t.ai_bg },
              { label: "AI viết caption", value: t.caption },
            ]}
          />
        </div>
      </main>
    </div>
  );
}
