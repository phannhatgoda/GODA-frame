"use client";
import { useState } from "react";
import { Link2, ScanFace, Sparkles, Wand2 } from "lucide-react";
import { cx } from "@/components/ui";

interface HeroSlide {
  id: string;
  label: string;
  slug: string;
  src: string;
  type: "avatar" | "invitation";
  backdrop: string;
  stat: string;
}

const HERO_SLIDES: HeroSlide[] = [
  {
    id: "gala-yep",
    label: "Gala YEP",
    slug: "gala-yep-2026",
    src: "/samples/starters/gala-yep.png",
    type: "avatar",
    backdrop: "from-amber-100 via-orange-50 to-rose-100",
    stat: "1.240 lượt tạo",
  },
  {
    id: "tet-2026",
    label: "Tết 2026",
    slug: "chuc-mung-nam-moi",
    src: "/samples/starters/tet-2026.png",
    type: "avatar",
    backdrop: "from-rose-100 via-amber-50 to-yellow-100",
    stat: "2.890 lượt tạo",
  },
  {
    id: "tech-ai",
    label: "Hội nghị AI",
    slug: "ai-summit-2026",
    src: "/samples/starters/tech-ai.png",
    type: "avatar",
    backdrop: "from-sky-100 via-indigo-50 to-blue-100",
    stat: "860 lượt tạo",
  },
  {
    id: "invitation-gala",
    label: "Thiệp VIP",
    slug: "thiep-moi-gala-vip",
    src: "/samples/starters/invitation-gala.png",
    type: "invitation",
    backdrop: "from-stone-900 via-neutral-900 to-stone-800",
    stat: "540 thiệp đã gửi",
  },
];

export function HeroShowcase({
  brandDomain = "khunghinh.app",
}: {
  brandDomain?: string;
}) {
  const [idx, setIdx] = useState(0);
  const active = HERO_SLIDES[idx];

  return (
    <div className="relative mx-auto w-full max-w-[440px] py-2 animate-pop">
      {/* Subtle layered floating artwork cards peeking behind on desktop */}
      <div
        aria-hidden
        className="pointer-events-none absolute -right-5 top-8 hidden w-28 rotate-[7deg] overflow-hidden rounded-2xl border border-white/80 bg-white p-1.5 shadow-lift sm:block"
      >
        <div className="aspect-[3/4] overflow-hidden rounded-xl bg-stone-900">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/samples/starters/inv-tet-2027.png"
            alt=""
            className="size-full object-cover"
          />
        </div>
      </div>

      <div
        aria-hidden
        className="pointer-events-none absolute -left-6 bottom-16 hidden w-24 -rotate-[8deg] overflow-hidden rounded-2xl border border-white/80 bg-white p-1.5 shadow-lift sm:block"
      >
        <div className="aspect-square overflow-hidden rounded-xl bg-gradient-to-br from-amber-50 to-orange-100">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/samples/starters/frame-vinh-danh-gold.png"
            alt=""
            className="size-full object-contain"
          />
        </div>
      </div>

      {/* Main studio preview card */}
      <div className="relative z-10 rounded-[28px] border border-line bg-white p-4 shadow-lift">
        {/* Browser / campaign link bar */}
        <div className="flex items-center justify-between gap-2 pb-3">
          <div className="flex min-w-0 items-center gap-2 rounded-full border border-line bg-canvas px-3 py-1 text-[11.5px] font-medium text-ink-2">
            <span className="size-1.5 shrink-0 rounded-full bg-ok" />
            <span className="truncate">
              {brandDomain}/f/{active.slug}
            </span>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[10.5px] font-semibold text-emerald-700">
            <span className="size-1.5 rounded-full bg-emerald-500" />
            {active.stat}
          </span>
        </div>

        {/* Artwork stage */}
        <div className="relative overflow-hidden rounded-[20px] border border-line-subtle bg-surface-2 p-4 sm:p-5">
          {/* Viewfinder corners */}
          <span aria-hidden className="pointer-events-none absolute left-3 top-3 size-3.5 border-l-[1.5px] border-t-[1.5px] border-ink/25" />
          <span aria-hidden className="pointer-events-none absolute right-3 top-3 size-3.5 border-r-[1.5px] border-t-[1.5px] border-ink/25" />
          <span aria-hidden className="pointer-events-none absolute bottom-3 left-3 size-3.5 border-b-[1.5px] border-l-[1.5px] border-ink/25" />
          <span aria-hidden className="pointer-events-none absolute bottom-3 right-3 size-3.5 border-b-[1.5px] border-r-[1.5px] border-ink/25" />

          {active.type === "avatar" ? (
            <div className="relative mx-auto aspect-square w-full max-w-[290px] overflow-hidden rounded-2xl border border-black/5 bg-white shadow-soft">
              {/* Soft studio portrait backdrop behind transparent PNG cutout */}
              <div className={cx("absolute inset-0 bg-gradient-to-br transition-colors duration-500", active.backdrop)} />
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="relative size-[74%] overflow-hidden rounded-full bg-gradient-to-b from-white/70 to-stone-200/80 shadow-inner">
                  {/* Stylized clean portrait inside the frame cutout */}
                  <div className="absolute inset-x-[20%] bottom-0 top-[52%] rounded-t-[48%] bg-gradient-to-b from-slate-700 to-slate-900" />
                  <div className="absolute left-1/2 top-[44%] h-[12%] w-[16%] -translate-x-1/2 rounded-b-xl bg-amber-200/95" />
                  <div className="absolute left-1/2 top-[19%] size-[31%] -translate-x-1/2 rounded-full bg-gradient-to-b from-amber-100 to-amber-200" />
                  <div className="absolute left-1/2 top-[16%] h-[15%] w-[32%] -translate-x-1/2 rounded-t-full bg-stone-800" />
                </div>
              </div>
              {/* Real studio graphic-design PNG frame overlay */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                key={active.src}
                src={active.src}
                alt={active.label}
                className="relative z-10 size-full object-contain transition-opacity duration-300"
              />
              {/* Subtle AI face-aligned pill */}
              <div className="absolute bottom-2.5 left-1/2 z-20 -translate-x-1/2 whitespace-nowrap rounded-full bg-ink/85 px-2.5 py-0.5 text-[10px] font-medium text-white backdrop-blur-sm">
                AI tự căn khuôn mặt 1:1
              </div>
            </div>
          ) : (
            <div className="relative mx-auto aspect-[3/4] w-full max-w-[224px] overflow-hidden rounded-2xl border border-black/10 bg-stone-900 shadow-soft">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                key={active.src}
                src={active.src}
                alt={active.label}
                className="size-full object-cover"
              />
              {/* Live personalized guest text overlay */}
              <div className="pointer-events-none absolute inset-x-4 top-[54%] text-center">
                <div className="text-[8.5px] font-semibold uppercase tracking-[0.22em] text-amber-200/80">
                  Trân trọng kính mời
                </div>
                <div className="mt-1 truncate font-serif text-[16px] font-bold tracking-tight text-amber-100 drop-shadow">
                  Nguyễn Minh Anh
                </div>
                <div className="mt-0.5 truncate text-[9.5px] font-medium text-amber-200/75">
                  Khách mời danh dự · VIP
                </div>
              </div>
            </div>
          )}

          {/* Quick real-artwork switcher pills */}
          <div className="mt-3.5 flex flex-wrap items-center justify-center gap-1.5">
            {HERO_SLIDES.map((slide, i) => (
              <button
                key={slide.id}
                type="button"
                onClick={() => setIdx(i)}
                className={cx(
                  "cursor-pointer rounded-full border px-2.5 py-1 text-[11px] font-medium transition",
                  idx === i
                    ? "border-ink bg-ink text-white shadow-xs"
                    : "border-line bg-white text-ink-2 hover:border-ink-3/50 hover:text-ink",
                )}
              >
                {slide.label}
              </button>
            ))}
          </div>
        </div>

        {/* Capability strip */}
        <div className="mt-3 grid grid-cols-3 gap-2 text-center text-[11px] font-medium text-ink-2">
          {[
            { icon: ScanFace, label: "Căn mặt AI" },
            { icon: Wand2, label: "Tách nền" },
            { icon: Sparkles, label: "21+ mẫu sẵn" },
          ].map((x) => (
            <span
              key={x.label}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-line bg-canvas px-2 py-2"
            >
              <x.icon className="size-3.5 shrink-0 text-brand" />
              <span className="truncate">{x.label}</span>
            </span>
          ))}
        </div>

        <div className="mt-2.5 flex h-10 items-center justify-center gap-2 rounded-xl bg-ink text-[13.5px] font-medium text-white">
          <Link2 className="size-3.5 opacity-75" />
          <span>Tải ảnh sắc nét & chia sẻ ngay</span>
        </div>
      </div>
    </div>
  );
}
