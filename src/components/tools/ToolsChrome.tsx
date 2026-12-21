import Link from "next/link";
import { ArrowRight, Eraser, QrCode, Scissors, ShieldCheck, Sparkles } from "lucide-react";
import { Logo } from "../ui";

export const FREE_TOOLS = [
  {
    href: "/tools/xoa-nen",
    id: "xoa-nen",
    title: "Xoá phông nền AI",
    short: "Xoá nền AI",
    desc: "Tách nền ảnh chân dung, thay nền màu thương hiệu hoặc làm mờ hậu cảnh miễn phí ngay trên trình duyệt.",
    icon: Scissors,
    badge: "AI trên máy",
  },
  {
    href: "/tools/duc-lo-khung",
    id: "duc-lo-khung",
    title: "Đục lỗ khung PNG trong suốt",
    short: "Đục lỗ PNG",
    desc: "Biến ảnh JPG hoặc file thiết kế chưa xoá nền thành khung PNG trong suốt tròn/vuông để ghép ảnh avatar.",
    icon: Eraser,
    badge: "Cho designer",
  },
  {
    href: "/tools/tao-qr",
    id: "tao-qr",
    title: "Tạo mã QR thương hiệu",
    short: "Tạo mã QR",
    desc: "Tạo mã QR sắc nét 1024px cho đường link, Zalo, Wi-Fi hoặc văn bản kèm màu sắc & logo riêng.",
    icon: QrCode,
    badge: "1024px PNG",
  },
] as const;

export function ToolsChrome({
  active,
  brand,
  children,
}: {
  active?: "hub" | "xoa-nen" | "duc-lo-khung" | "tao-qr";
  brand: { name: string; logoUrl: string; slogan?: string; showNameWithLogo?: boolean };
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-dvh bg-canvas text-ink">
      <header className="sticky top-0 z-30 border-b border-line/80 bg-canvas/85 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex items-center gap-6">
            <Link href="/"><Logo brand={brand} /></Link>
            <nav className="hidden items-center gap-1 md:flex">
              <Link href="/" className="rounded-lg px-3 py-1.5 text-sm font-medium text-ink-2 transition hover:bg-ink/[0.045] hover:text-ink">Trang chủ</Link>
              <Link href="/community" className="rounded-lg px-3 py-1.5 text-sm font-medium text-ink-2 transition hover:bg-ink/[0.045] hover:text-ink">Cộng đồng</Link>
              <Link href="/tools" className="rounded-lg bg-brand-50 px-3 py-1.5 text-sm font-semibold text-brand">Công cụ miễn phí</Link>
              <Link href="/#pricing" className="rounded-lg px-3 py-1.5 text-sm font-medium text-ink-2 transition hover:bg-ink/[0.045] hover:text-ink">Bảng giá</Link>
            </nav>
          </div>
          <div className="flex items-center gap-2">
            <Link
              href="/dashboard/new"
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-brand px-4 text-xs font-semibold text-white transition hover:bg-brand-600 sm:text-sm"
            >
              Tạo khung sự kiện <ArrowRight className="size-3.5" />
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-12">
        {/* Quick Tool Switcher */}
        <div className="mb-8 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            <Link
              href="/tools"
              className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                active === "hub" ? "border-ink bg-ink text-white" : "border-line bg-white text-ink-2 hover:text-ink"
              }`}
            >
              <Sparkles className="size-3.5" /> Tất cả công cụ
            </Link>
            {FREE_TOOLS.map((t) => {
              const Icon = t.icon;
              const isAct = active === t.id;
              return (
                <Link
                  key={t.id}
                  href={t.href}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                    isAct ? "border-brand bg-brand text-white" : "border-line bg-white text-ink-2 hover:border-brand/40 hover:text-ink"
                  }`}
                >
                  <Icon className="size-3.5" /> {t.short}
                </Link>
              );
            })}
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs text-ink-3">
            <ShieldCheck className="size-4 text-emerald-600" /> Xử lý 100% trên máy của bạn · Không lưu ảnh lên server
          </span>
        </div>

        {children}

        {/* Conversion CTA Banner */}
        <section className="mt-14 overflow-hidden rounded-3xl bg-ink p-7 text-white shadow-lift sm:p-10">
          <div className="flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
            <div className="max-w-xl">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-amber-300">
                <Sparkles className="size-3.5" /> Miễn phí bắt đầu
              </div>
              <h2 className="mt-3 text-xl font-bold tracking-[-0.02em] sm:text-2xl">
                Cần tạo trang ghép Khung Avatar & Thiệp mời cho cả sự kiện?
              </h2>
              <p className="mt-2 text-sm text-white/70">
                Tạo trang riêng với tên miền đẹp <code className="rounded bg-white/15 px-1.5 py-0.5 text-white">ten-su-kien.khunghinh.app</code>, AI tự căn mặt, đếm ngược sự kiện và thống kê lượt tạo theo thời gian thực.
              </p>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <Link
                href="/community"
                className="inline-flex h-11 items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-4 text-sm font-semibold text-white transition hover:bg-white/20"
              >
                Xem mẫu Cộng đồng
              </Link>
              <Link
                href="/dashboard/new"
                className="inline-flex h-11 items-center gap-1.5 rounded-xl bg-brand px-5 text-sm font-semibold text-white transition hover:bg-brand-600"
              >
                Tạo miễn phí ngay <ArrowRight className="size-4" />
              </Link>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
