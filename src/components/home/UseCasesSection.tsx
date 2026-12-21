"use client";
import { Award, Briefcase, CalendarHeart, Megaphone, Sparkles } from "lucide-react";

const USE_CASES = [
  {
    icon: CalendarHeart,
    tag: "Truyền thông nội bộ",
    title: "Year End Party & Gala Dinner",
    desc: "Đồng bộ ảnh đại diện toàn công ty trước thềm sự kiện. Hàng trăm nhân sự cùng đổi avatar chỉ trong 1 buổi sáng.",
    accent: "#C8102E",
    tint: "#FFF1F2",
    sample: "YEP 2026 · Bứt phá",
  },
  {
    icon: Megaphone,
    tag: "Sự kiện & Ra mắt",
    title: "Kick-off, Hội nghị & Ra mắt sản phẩm",
    desc: "Phủ sóng nhận diện đồng bộ trên Facebook, LinkedIn và Zalo với hashtag & caption viết sẵn bởi AI.",
    accent: "#2346FF",
    tint: "#EFF6FF",
    sample: "Kick-off Q1 · Go Forward",
  },
  {
    icon: Award,
    tag: "Trải nghiệm khách mời",
    title: "Thiệp mời VIP & Workshop cá nhân hoá",
    desc: "Khách tự gõ tên, chức danh và tải thiệp chuẩn thiết kế. Loại bỏ hoàn toàn thao tác xuất file thủ công cho từng người.",
    accent: "#B4532A",
    tint: "#FEF7EC",
    sample: "Trân trọng kính mời",
  },
  {
    icon: Briefcase,
    tag: "Thương hiệu tuyển dụng",
    title: "Tuyển dụng & Ngày hội văn hoá",
    desc: "Biến mỗi CBNV thành đại sứ thương hiệu nhà tuyển dụng với khung avatar chuyên nghiệp chạy trên tên miền riêng.",
    accent: "#0F9D74",
    tint: "#ECFDF5",
    sample: "We Are Hiring · 2026",
  },
];

const V2_METRICS = [
  { value: "3 phút", label: "Thiết lập trọn bộ chiến dịch nhờ AI v2" },
  { value: "10 giây", label: "Thời gian khách tạo xong avatar hoặc thiệp mời" },
  { value: "0 ảnh", label: "Dữ liệu khuôn mặt tải lên máy chủ (xử lý tại chỗ)" },
];

const CASE_ICONS = [CalendarHeart, Megaphone, Award, Briefcase] as const;

export interface UseCaseItem {
  tag: string;
  title: string;
  desc: string;
  sample: string;
  accent: string;
  tint: string;
}

export interface MetricItem {
  value: string;
  label: string;
}

export function UseCasesSection({
  badge = "Ứng dụng thực tế",
  title = "Một nền tảng cho mọi chiến dịch lan toả hình ảnh của doanh nghiệp.",
  items = USE_CASES,
  metrics = V2_METRICS,
}: {
  badge?: string;
  title?: string;
  items?: readonly UseCaseItem[];
  metrics?: readonly MetricItem[];
}) {
  return (
    <div className="border-b border-line bg-white py-20 lg:py-24">
      <div className="mx-auto max-w-6xl px-5 sm:px-6">
        <div className="max-w-2xl">
          {badge && (
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand">
              <Sparkles className="size-3.5" /> {badge}
            </div>
          )}
          {title && (
            <h2 className="mt-2.5 text-2xl font-bold leading-[1.15] tracking-[-0.028em] text-ink sm:text-[36px]">
              {title}
            </h2>
          )}
        </div>

        {items.length > 0 && (
          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {items.map((item, idx) => {
              const Icon = CASE_ICONS[idx % CASE_ICONS.length];
              return (
                <div key={idx} className="flex flex-col overflow-hidden rounded-[22px] border border-line bg-canvas/50 transition hover:border-ink-3/35 hover:bg-white">
                  {/* Crisp visual mini-illustration header */}
                  <div className="relative flex h-32 items-center justify-center border-b border-line-subtle p-4" style={{ background: item.tint }}>
                    <span aria-hidden className="pointer-events-none absolute left-2.5 top-2.5 size-2.5 border-l border-t border-black/20" />
                    <span aria-hidden className="pointer-events-none absolute right-2.5 top-2.5 size-2.5 border-r border-t border-black/20" />
                    <span aria-hidden className="pointer-events-none absolute bottom-2.5 left-2.5 size-2.5 border-b border-l border-black/20" />
                    <span aria-hidden className="pointer-events-none absolute bottom-2.5 right-2.5 size-2.5 border-b border-r border-black/20" />
                    <div className="flex items-center gap-3 rounded-2xl border border-black/10 bg-white px-3.5 py-2.5 shadow-soft">
                      <span className="grid size-9 shrink-0 place-items-center rounded-xl text-white" style={{ background: item.accent }}>
                        <Icon className="size-4" />
                      </span>
                      <div className="min-w-0">
                        <div className="text-[10.5px] font-medium text-ink-3">{item.tag}</div>
                        <div className="truncate text-xs font-semibold text-ink">{item.sample}</div>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-1 flex-col p-5">
                    <h3 className="text-[15.5px] font-semibold tracking-[-0.01em] text-ink">{item.title}</h3>
                    <p className="mt-2 text-[13.5px] leading-relaxed text-ink-2">{item.desc}</p>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Architectural metrics bar */}
        {metrics.length > 0 && (
          <div className="mt-10 grid gap-px overflow-hidden rounded-2xl border border-line bg-line sm:grid-cols-3">
            {metrics.map((m, idx) => (
              <div key={idx} className="bg-canvas px-6 py-5">
                <div className="text-2xl font-bold tracking-[-0.03em] text-ink tabular-nums sm:text-3xl">{m.value}</div>
                <div className="mt-1 text-xs leading-relaxed text-ink-2">{m.label}</div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
