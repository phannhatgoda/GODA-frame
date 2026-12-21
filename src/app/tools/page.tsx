import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { FREE_TOOLS, ToolsChrome } from "@/components/tools/ToolsChrome";
import { getSite } from "@/lib/site";

export const metadata = {
  title: "Công cụ xử lý ảnh & QR miễn phí — Xoá nền AI, Đục lỗ khung PNG, Tạo mã QR",
  description: "Bộ công cụ miễn phí chạy 100% trên trình duyệt: Xoá phông nền ảnh bằng AI, Đục lỗ khung PNG trong suốt và Tạo mã QR thương hiệu 1024px.",
};

export default async function ToolsHubPage() {
  const site = await getSite();
  return (
    <ToolsChrome active="hub" brand={site.brand}>
      <div className="max-w-2xl">
        <h1 className="text-3xl font-bold tracking-[-0.025em] text-ink sm:text-4xl">
          Bộ công cụ xử lý ảnh & QR miễn phí
        </h1>
        <p className="mt-2 text-base text-ink-2">
          Chạy trực tiếp trên trình duyệt — không giới hạn lượt, không đóng dấu watermark, ảnh không rời khỏi thiết bị của bạn.
        </p>
      </div>

      <div className="mt-8 grid gap-5 sm:grid-cols-3">
        {FREE_TOOLS.map((t) => {
          const Icon = t.icon;
          return (
            <Link
              key={t.id}
              href={t.href}
              className="group flex flex-col justify-between rounded-3xl border border-line bg-white p-6 shadow-soft transition hover:-translate-y-0.5 hover:border-brand/50 hover:shadow-lift"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="grid size-12 place-items-center rounded-2xl bg-brand-50 text-brand transition group-hover:bg-brand group-hover:text-white">
                    <Icon className="size-6" />
                  </span>
                  <span className="rounded-full bg-surface-2 px-2.5 py-0.5 text-[11px] font-semibold text-ink-2">{t.badge}</span>
                </div>
                <h2 className="mt-4 text-lg font-bold text-ink group-hover:text-brand">{t.title}</h2>
                <p className="mt-1.5 text-sm leading-relaxed text-ink-2">{t.desc}</p>
              </div>
              <div className="mt-5 inline-flex items-center gap-1 text-sm font-semibold text-brand">
                Mở công cụ <ArrowRight className="size-4 transition group-hover:translate-x-0.5" />
              </div>
            </Link>
          );
        })}
      </div>
    </ToolsChrome>
  );
}
