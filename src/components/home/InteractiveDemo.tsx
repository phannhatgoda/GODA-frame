"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  BarChart3,
  Check,
  ExternalLink,
  ImagePlus,
  Mail,
  Pause,
  Play,
  RotateCcw,
  ScanFace,
  Sparkles,
  UserRoundCheck,
  Wand2,
} from "lucide-react";
import { cx } from "@/components/ui";
import { extractCampaignSlug, type DemoCampaignItem } from "@/lib/siteTypes";

type DemoTab = "avatar" | "invitation" | "ai";

const AVATAR_FRAMES = [
  { id: "ring", label: "Vòng tròn sự kiện", src: "/samples/avatar-ring.svg" },
  { id: "badge", label: "Băng rôn chiến dịch", src: "/samples/avatar-badge.svg" },
] as const;

const BG_MODES = [
  { id: "original", label: "Nền gốc", cls: "from-stone-200 via-stone-300 to-stone-400" },
  { id: "brand", label: "Tách nền thương hiệu", cls: "from-orange-100 via-rose-100 to-amber-100" },
  { id: "studio", label: "Studio tối", cls: "from-neutral-800 via-neutral-900 to-black" },
] as const;

const FILTERS = [
  { id: "none", label: "Gốc", css: "none" },
  { id: "bright", label: "Tươi sáng", css: "brightness(1.08) contrast(1.05) saturate(1.12)" },
  { id: "warm", label: "Ấm áp", css: "sepia(.16) saturate(1.22) brightness(1.04)" },
  { id: "bw", label: "Đen trắng", css: "grayscale(1) contrast(1.12)" },
] as const;

const TEXT_STYLES = [
  { id: "classic", label: "Cổ điển", style: { color: "#2A1A10" } as React.CSSProperties },
  { id: "lift", label: "Nổi khối", style: { color: "#1C1917", textShadow: "0 4px 12px rgba(0,0,0,0.22)" } as React.CSSProperties },
  {
    id: "gold",
    label: "Vàng kim",
    style: {
      background: "linear-gradient(135deg, #92400E 0%, #D97706 48%, #78350F 100%)",
      WebkitBackgroundClip: "text",
      color: "transparent",
    } as React.CSSProperties,
  },
  { id: "outline", label: "Viền sắc nét", style: { color: "#FFFDF9", WebkitTextStroke: "1.2px #78350F" } as React.CSSProperties },
] as const;

const AI_SCENARIOS = [
  {
    id: "yep",
    label: "Year End Party 2026",
    prompt: "Tạo chiến dịch Year End Party 2026 chủ đề Bứt Phá, phong cách lễ hội đỏ vàng sang trọng cho 400 nhân viên.",
    template: "Lễ hội (Festive)",
    palette: ["#C8102E", "#F5C542", "#7F0A1C", "#FFF6E0"],
    headline: "Cùng khoác màu áo Year End Party 2026",
    subheadline: "Tải ảnh chân dung lên — AI tự căn mặt và tạo avatar đồng bộ chỉ trong 10 giây.",
    hashtag: "#YearEndParty2026 #ButPha",
    cta: "Tải ảnh & chia sẻ",
    steps: [
      "Nhận diện sự kiện: Tất niên nội bộ (400 nhân sự)",
      "Chọn mẫu Lễ hội · Phối 4 màu đỏ son – vàng kim",
      "Sinh sẵn tiêu đề, hashtag & 3 caption đăng Facebook/Zalo",
    ],
  },
  {
    id: "kickoff",
    label: "Kick-off Q1 Công nghệ",
    prompt: "Chiến dịch Kick-off Q1 công ty công nghệ, tông xanh dương hiện đại, năng động cho đội ngũ 200 kỹ sư.",
    template: "Bold",
    palette: ["#2346FF", "#93C5FD", "#F3F6FF", "#0B1233"],
    headline: "Sẵn sàng bứt tốc · Kick-off Q1 2026",
    subheadline: "Đổi ảnh đại diện đồng bộ cùng team, tự động tách nền và gợi ý caption chuyên nghiệp.",
    hashtag: "#KickoffQ1 #TechForward",
    cta: "Tạo avatar ngay",
    steps: [
      "Nhận diện sự kiện: Kick-off doanh nghiệp công nghệ",
      "Chọn mẫu Bold · Bảng màu xanh dương tương phản cao",
      "Bật sẵn AI căn mặt, tách nền và bộ lọc màu sáng",
    ],
  },
  {
    id: "gala",
    label: "Thiệp mời Gala VIP",
    prompt: "Thiệp mời cá nhân hoá cho Gala Tri Ân khách hàng VIP, nền tối sang trọng, khách tự nhập tên.",
    template: "Studio",
    palette: ["#D97706", "#FDE68A", "#111110", "#FAFAF9"],
    headline: "Trân trọng kính mời · Gala Tri Ân 2026",
    subheadline: "Nhập tên của quý khách để nhận thiệp mời cá nhân hoá chuẩn thiết kế trong tích tắc.",
    hashtag: "#GalaTriAn2026",
    cta: "Nhận thiệp của tôi",
    steps: [
      "Nhận diện loại: Thiệp mời cá nhân hoá (có ô nhập tên)",
      "Chọn mẫu Studio nền tối · Chữ vàng đồng sang trọng",
      "Thiết lập sẵn hiệu ứng chữ nổi & nút tải PNG sắc nét",
    ],
  },
] as const;

export function InteractiveDemo({
  ctaHref,
  badge = "Trải nghiệm trực tiếp · Không cần đăng nhập",
  title = "Thử ngay những gì khách hàng và ban tổ chức sẽ thao tác.",
  subtitle = "Bấm thử từng chế độ bên dưới để xem AI tự căn khuôn mặt, tách nền, cá nhân hoá thiệp mời và dựng trọn bộ chiến dịch tự động trong v2.",
  campaigns = [],
  embedHeight = 700,
}: {
  ctaHref: string;
  badge?: string;
  title?: string;
  subtitle?: string;
  campaigns?: DemoCampaignItem[];
  embedHeight?: number;
}) {
  const realCampaigns = (campaigns || [])
    .map((c) => ({ ...c, resolvedSlug: extractCampaignSlug(c.slug) }))
    .filter((c) => c.resolvedSlug.length >= 3);
  const [realIdx, setRealIdx] = useState(0);
  const [tab, setTab] = useState<DemoTab>("avatar");

  // Avatar demo state
  const [frameIdx, setFrameIdx] = useState(0);
  const [faceAligned, setFaceAligned] = useState(true);
  const [bgIdx, setBgIdx] = useState(1);
  const [filterIdx, setFilterIdx] = useState(0);
  const [customPhoto, setCustomPhoto] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  // Invitation demo state
  const [guestName, setGuestName] = useState("Nguyễn Minh Anh");
  const [guestRole, setGuestRole] = useState("Trưởng phòng Truyền thông");
  const [textStyleIdx, setTextStyleIdx] = useState(2);

  // AI Architect demo state
  const [aiIdx, setAiIdx] = useState(0);
  const aiScene = AI_SCENARIOS[aiIdx];

  // Scroll-triggered auto-walkthrough demo state
  const sectionRef = useRef<HTMLDivElement>(null);
  const [inView, setInView] = useState(false);
  const [autoPlay, setAutoPlay] = useState(true);
  const [typingField, setTypingField] = useState<"name" | "role" | null>(null);

  const stopAuto = useCallback(() => {
    setAutoPlay(false);
    setTypingField(null);
  }, []);

  useEffect(() => {
    const el = sectionRef.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setInView(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        setInView(entries.some((e) => e.isIntersecting));
      },
      { threshold: 0.25 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!inView || !autoPlay || realCampaigns.length > 0 || customPhoto) return;
    let cancelled = false;
    const timers: number[] = [];
    const wait = (ms: number) =>
      new Promise<void>((resolve) => {
        const id = window.setTimeout(() => resolve(), ms);
        timers.push(id);
      });

    async function typeInto(setter: (v: string) => void, target: string, field: "name" | "role") {
      setTypingField(field);
      setter("");
      for (let i = 1; i <= target.length; i++) {
        if (cancelled) return;
        setter(target.slice(0, i));
        await wait(55);
      }
      setTypingField(null);
    }

    async function runLoop() {
      const sampleGuests = [
        { name: "Trần Hoàng Nam", role: "Giám đốc Marketing" },
        { name: "Nguyễn Minh Anh", role: "Trưởng phòng Truyền thông" },
      ];
      let round = 0;

      while (!cancelled) {
        // 1. Tab Avatar: show face alignment snap, background swap, filter
        setTab("avatar");
        setFaceAligned(false);
        setBgIdx(0);
        setFilterIdx(0);
        await wait(900);
        if (cancelled) break;
        setFaceAligned(true);
        await wait(1100);
        if (cancelled) break;
        setBgIdx(1);
        await wait(900);
        if (cancelled) break;
        setBgIdx(2);
        setFilterIdx(1);
        await wait(1200);
        if (cancelled) break;

        // 2. Tab Invitation: live typing into Name & Role synced with invitation card + text effects
        const guest = sampleGuests[round % sampleGuests.length];
        setTab("invitation");
        setTextStyleIdx(0);
        setGuestName("");
        setGuestRole("");
        await wait(450);
        if (cancelled) break;
        await typeInto(setGuestName, guest.name, "name");
        if (cancelled) break;
        await wait(250);
        await typeInto(setGuestRole, guest.role, "role");
        if (cancelled) break;
        await wait(600);
        if (cancelled) break;
        setTextStyleIdx(2); // Vàng kim
        await wait(900);
        if (cancelled) break;
        setTextStyleIdx(1); // Nổi khối
        await wait(1100);
        if (cancelled) break;

        // 3. Tab AI Architect: cycle through scenarios
        setTab("ai");
        setAiIdx(0);
        await wait(1500);
        if (cancelled) break;
        setAiIdx(1);
        await wait(1500);
        if (cancelled) break;
        setAiIdx(2);
        await wait(1600);
        if (cancelled) break;

        round++;
      }
    }

    void runLoop();
    return () => {
      cancelled = true;
      timers.forEach((id) => window.clearTimeout(id));
      setTypingField(null);
    };
  }, [inView, autoPlay, realCampaigns.length, customPhoto]);

  function onPickPhoto(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    if (customPhoto) URL.revokeObjectURL(customPhoto);
    setCustomPhoto(URL.createObjectURL(f));
  }

  if (realCampaigns.length > 0) {
    const active = realCampaigns[Math.min(realIdx, realCampaigns.length - 1)];
    const slug = active.resolvedSlug;
    return (
      <div id="demo" className="scroll-mt-20 border-b border-line bg-canvas py-20 lg:py-24">
        <div className="mx-auto max-w-6xl px-5 sm:px-6">
          <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
            <div className="max-w-2xl">
              {badge && (
                <span className="inline-flex items-center gap-2 rounded-full border border-line bg-white px-3 py-1 text-xs font-medium text-ink-2">
                  <Sparkles className="size-3.5 text-brand" /> {badge}
                </span>
              )}
              {title && (
                <h2 className="mt-4 text-2xl font-bold leading-[1.15] tracking-[-0.028em] text-ink sm:text-[36px]">
                  {title}
                </h2>
              )}
              {subtitle && (
                <p className="mt-3 text-[15.5px] leading-relaxed text-ink-2">
                  {subtitle}
                </p>
              )}
            </div>

            {realCampaigns.length > 1 && (
              <div className="inline-flex w-full flex-wrap rounded-2xl border border-line bg-white p-1.5 shadow-soft sm:w-auto">
                {realCampaigns.map((item, idx) => (
                  <button
                    key={item.resolvedSlug + idx}
                    type="button"
                    onClick={() => setRealIdx(idx)}
                    className={cx(
                      "flex flex-1 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-xl px-3.5 py-2 text-[13px] font-medium transition sm:flex-initial",
                      realIdx === idx ? "bg-ink text-white shadow-sm" : "text-ink-2 hover:bg-canvas hover:text-ink",
                    )}
                  >
                    <Sparkles className="size-3.5" />
                    {item.label || item.resolvedSlug}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Real embedded campaign stage (tracks live analytics under ?src=home-demo) */}
          <div className="mt-8 overflow-hidden rounded-[26px] border border-line bg-white shadow-lift">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-surface-2/80 px-4 py-3 sm:px-6">
              <div className="flex items-center gap-2 text-xs font-medium text-ink-2">
                <span className="size-2 rounded-full bg-emerald-500" />
                <span>Chiến dịch thực tế:</span>
                <strong className="text-ink">{active.label || slug}</strong>
                <span className="hidden text-ink-3 sm:inline">· Mọi lượt tạo ảnh đều được đo lường trực tiếp</span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {active.showDemoLink !== false && (
                  <a
                    href={`/f/${slug}?src=home-demo`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line bg-white px-3 text-xs font-medium text-ink transition hover:border-brand/50 hover:text-brand"
                  >
                    Mở trang đầy đủ <ExternalLink className="size-3.5" />
                  </a>
                )}
                {active.showReportLink !== false && (
                  <a
                    href={`/r/${slug}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-ink px-3 text-xs font-medium text-white transition hover:bg-ink-2"
                  >
                    <BarChart3 className="size-3.5" /> Xem báo cáo đo lường
                  </a>
                )}
              </div>
            </div>

            <iframe
              key={slug}
              src={`/embed/${slug}?src=home-demo`}
              title={active.label || `Trải nghiệm ${slug}`}
              allow="camera; clipboard-write"
              loading="lazy"
              className="block w-full border-0 bg-white"
              style={{ height: `${Math.min(1100, Math.max(480, embedHeight || 700))}px` }}
            />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div ref={sectionRef} id="demo" className="scroll-mt-20 border-b border-line bg-canvas py-20 lg:py-24">
      <div className="mx-auto max-w-6xl px-5 sm:px-6">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div className="max-w-2xl">
            <div className="flex flex-wrap items-center gap-2">
              {badge && (
                <span className="inline-flex items-center gap-2 rounded-full border border-line bg-white px-3 py-1 text-xs font-medium text-ink-2">
                  <Sparkles className="size-3.5 text-brand" /> {badge}
                </span>
              )}
              <button
                type="button"
                onClick={() => setAutoPlay((v) => !v)}
                className={cx(
                  "inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition",
                  autoPlay
                    ? "border-brand/35 bg-brand-50/70 text-brand"
                    : "border-line bg-white text-ink-3 hover:text-ink",
                )}
              >
                {autoPlay ? <Pause className="size-3" /> : <Play className="size-3" />}
                {autoPlay ? "Đang trình diễn tự động" : "Xem trình diễn tự động"}
              </button>
            </div>
            {title && (
              <h2 className="mt-4 text-2xl font-bold leading-[1.15] tracking-[-0.028em] text-ink sm:text-[36px]">
                {title}
              </h2>
            )}
            {subtitle && (
              <p className="mt-3 text-[15.5px] leading-relaxed text-ink-2">
                {subtitle}
              </p>
            )}
          </div>

          <div className="scrollbar-none flex w-full gap-1 overflow-x-auto rounded-2xl border border-line bg-white p-1.5 shadow-soft sm:inline-flex sm:w-auto sm:gap-0">
            {[
              { id: "avatar" as const, icon: UserRoundCheck, label: "Frame Avatar AI" },
              { id: "invitation" as const, icon: Mail, label: "Thiệp mời" },
              { id: "ai" as const, icon: Wand2, label: "AI tạo chiến dịch" },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  stopAuto();
                  setTab(t.id);
                }}
                className={cx(
                  "flex shrink-0 flex-1 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-2.5 py-2 text-[12px] font-medium transition sm:flex-initial sm:gap-2 sm:px-3.5 sm:text-[13px]",
                  tab === t.id ? "bg-ink text-white shadow-sm" : "text-ink-2 hover:bg-canvas hover:text-ink",
                )}
              >
                <t.icon className="size-3.5 shrink-0 sm:size-4" />
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {/* Demo Stage */}
        <div className="mt-10 overflow-hidden rounded-[26px] border border-line bg-white shadow-lift">
          {tab === "avatar" && (
            <div className="grid min-w-0 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)]">
              {/* Live visual canvas */}
              <div className="relative flex min-w-0 flex-col items-center justify-center border-b border-line bg-surface-2 p-6 sm:p-10 lg:border-b-0 lg:border-r">
                <span aria-hidden className="pointer-events-none absolute left-4 top-4 size-4 border-l-[1.5px] border-t-[1.5px] border-ink/25" />
                <span aria-hidden className="pointer-events-none absolute right-4 top-4 size-4 border-r-[1.5px] border-t-[1.5px] border-ink/25" />
                <span aria-hidden className="pointer-events-none absolute bottom-4 left-4 size-4 border-b-[1.5px] border-l-[1.5px] border-ink/25" />
                <span aria-hidden className="pointer-events-none absolute bottom-4 right-4 size-4 border-b-[1.5px] border-r-[1.5px] border-ink/25" />

                <div className="relative aspect-square w-full max-w-[330px] overflow-hidden rounded-[26px] border border-line bg-white shadow-soft">
                  {/* Backdrop */}
                  <div className={cx("absolute inset-0 bg-gradient-to-br transition-all duration-500", BG_MODES[bgIdx].cls)} />

                  {/* Portrait layer */}
                  <div
                    className="absolute inset-0 transition-all duration-500 ease-out"
                    style={{
                      filter: FILTERS[filterIdx].css,
                      transform: faceAligned ? "translate(0%, 0%) scale(1)" : "translate(11%, 9%) scale(0.86)",
                    }}
                  >
                    {customPhoto ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={customPhoto} alt="Ảnh thử của bạn" className="size-full object-cover" />
                    ) : (
                      <div className="relative size-full">
                        {/* Subtle stylized studio portrait */}
                        <div className="absolute inset-x-[21%] bottom-0 top-[50%] rounded-t-[48%] bg-gradient-to-b from-slate-700 to-slate-900" />
                        <div className="absolute left-1/2 top-[43%] h-[12%] w-[16%] -translate-x-1/2 rounded-b-xl bg-amber-200/90" />
                        <div className="absolute left-1/2 top-[18%] size-[30%] -translate-x-1/2 rounded-full bg-gradient-to-b from-amber-100 to-amber-200 shadow-inner" />
                        <div className="absolute left-1/2 top-[15%] h-[15%] w-[31%] -translate-x-1/2 rounded-t-full bg-stone-800" />
                      </div>
                    )}
                  </div>

                  {/* Face alignment reticle */}
                  {faceAligned && (
                    <div className="pointer-events-none absolute left-1/2 top-[31%] size-[34%] -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-dashed border-brand/70 transition-opacity">
                      <span className="absolute -bottom-5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-ink/85 px-2 py-0.5 text-[10px] font-medium text-white">
                        AI đã căn giữa khuôn mặt
                      </span>
                    </div>
                  )}

                  {/* Frame overlay */}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={AVATAR_FRAMES[frameIdx].src} alt="Frame mẫu" className="pointer-events-none absolute inset-0 size-full object-contain" />
                </div>

                <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-line bg-white px-3.5 py-2 text-xs font-medium text-ink shadow-soft transition hover:border-ink-3/45"
                  >
                    <ImagePlus className="size-3.5 text-brand" /> Thử bằng ảnh của bạn
                  </button>
                  {customPhoto && (
                    <button
                      type="button"
                      onClick={() => {
                        URL.revokeObjectURL(customPhoto);
                        setCustomPhoto(null);
                      }}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-line bg-white px-3 py-2 text-xs font-medium text-ink-3 hover:text-ink"
                    >
                      <RotateCcw className="size-3.5" /> Ảnh mẫu
                    </button>
                  )}
                  <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={onPickPhoto} />
                </div>
              </div>

              {/* Interactive Controls */}
              <div className="flex flex-col justify-between p-6 sm:p-8">
                <div className="space-y-6">
                  <div>
                    <div className="text-xs font-semibold text-brand">Trải nghiệm khách hàng · 10 giây</div>
                    <h3 className="mt-1 text-xl font-bold tracking-[-0.02em] text-ink">
                      Tải ảnh lên, AI tự căn mặt & tách nền ngay trên máy
                    </h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-ink-2">
                      Toàn bộ xử lý chạy trên trình duyệt bằng MediaPipe — không gửi ảnh cá nhân lên máy chủ, đảm bảo riêng tư tuyệt đối.
                    </p>
                  </div>

                  <div>
                    <div className="mb-2 text-xs font-medium text-ink-3">1. Chọn kiểu khung mẫu</div>
                    <div className="grid grid-cols-2 gap-2">
                      {AVATAR_FRAMES.map((f, i) => (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => {
                            stopAuto();
                            setFrameIdx(i);
                          }}
                          className={cx(
                            "cursor-pointer rounded-xl border px-3 py-2.5 text-left text-xs font-medium transition",
                            frameIdx === i ? "border-brand bg-brand-50/50 text-ink" : "border-line bg-canvas text-ink-2 hover:bg-white",
                          )}
                        >
                          {f.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <button
                      type="button"
                      onClick={() => {
                        stopAuto();
                        setFaceAligned((v) => !v);
                      }}
                      className={cx(
                        "flex cursor-pointer items-center justify-between rounded-xl border px-3.5 py-3 text-left transition",
                        faceAligned ? "border-brand bg-brand-50/50" : "border-line bg-canvas hover:bg-white",
                      )}
                    >
                      <div>
                        <div className="flex items-center gap-1.5 text-xs font-semibold text-ink">
                          <ScanFace className="size-3.5 text-brand" /> AI căn mặt
                        </div>
                        <div className="mt-0.5 text-[11px] text-ink-3">{faceAligned ? "Đang bật" : "Đang tắt"}</div>
                      </div>
                      <span className={cx("grid size-5 place-items-center rounded-full text-white", faceAligned ? "bg-brand" : "bg-stone-300")}>
                        <Check className="size-3" />
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        stopAuto();
                        setBgIdx((i) => (i + 1) % BG_MODES.length);
                      }}
                      className="flex cursor-pointer items-center justify-between rounded-xl border border-line bg-canvas px-3.5 py-3 text-left transition hover:border-brand/40 hover:bg-white"
                    >
                      <div>
                        <div className="flex items-center gap-1.5 text-xs font-semibold text-ink">
                          <Wand2 className="size-3.5 text-brand" /> Tách / đổi nền
                        </div>
                        <div className="mt-0.5 text-[11px] text-ink-3">{BG_MODES[bgIdx].label}</div>
                      </div>
                      <span className="text-[11px] font-medium text-brand">Đổi</span>
                    </button>
                  </div>

                  <div>
                    <div className="mb-2 text-xs font-medium text-ink-3">2. Bộ lọc màu ảnh</div>
                    <div className="flex flex-wrap gap-1.5">
                      {FILTERS.map((fl, i) => (
                        <button
                          key={fl.id}
                          type="button"
                          onClick={() => {
                            stopAuto();
                            setFilterIdx(i);
                          }}
                          className={cx(
                            "cursor-pointer rounded-full border px-3 py-1 text-xs font-medium transition",
                            filterIdx === i ? "border-ink bg-ink text-white" : "border-line bg-canvas text-ink-2 hover:bg-white",
                          )}
                        >
                          {fl.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="mt-6 border-t border-line-subtle pt-5">
                  <Link href={ctaHref} className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-brand px-5 text-sm font-medium text-white transition hover:bg-brand-600">
                    Tạo trang frame cho sự kiện của bạn <ArrowRight className="size-4" />
                  </Link>
                </div>
              </div>
            </div>
          )}

          {tab === "invitation" && (
            <div className="grid min-w-0 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)]">
              <div className="relative flex min-w-0 items-center justify-center border-b border-line bg-surface-2 p-6 sm:p-10 lg:border-b-0 lg:border-r">
                <div className="relative aspect-[4/5] w-full max-w-[300px] overflow-hidden rounded-[22px] border border-line bg-[#FBF7F0] shadow-lift">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src="/samples/invitation-classic.svg" alt="Thiệp mời mẫu" className="size-full object-cover" />
                  {/* Exact blank slot between "Trân trọng kính mời" (47.4%) and gold divider line (59.3%) */}
                  <div className="pointer-events-none absolute inset-x-7 top-[48.8%] bottom-[41.2%] flex flex-col items-center justify-center text-center">
                    <div
                      className={cx(
                        "max-w-full truncate font-serif text-[18px] font-bold leading-tight tracking-tight transition-all sm:text-[19px]",
                        typingField === "name" && "after:ml-0.5 after:inline-block after:h-4 after:w-[1.5px] after:animate-pulse after:bg-brand after:align-middle",
                      )}
                      style={TEXT_STYLES[textStyleIdx].style}
                    >
                      {guestName || "Tên khách mời"}
                    </div>
                    <div
                      className={cx(
                        "mt-0.5 max-w-full truncate text-[10.5px] font-medium leading-tight text-amber-900/80",
                        typingField === "role" && "after:ml-0.5 after:inline-block after:h-3 after:w-[1.5px] after:animate-pulse after:bg-brand after:align-middle",
                      )}
                    >
                      {guestRole || "Chức danh / Đơn vị"}
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex flex-col justify-between p-6 sm:p-8">
                <div className="space-y-5">
                  <div>
                    <div className="text-xs font-semibold text-brand">Thiệp mời cá nhân hoá</div>
                    <h3 className="mt-1 text-xl font-bold tracking-[-0.02em] text-ink">
                      Khách tự nhập tên — nhận thiệp chuẩn thiết kế ngay lập tức
                    </h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-ink-2">
                      Không cần bộ phận thiết kế xuất hàng trăm file riêng lẻ. Hỗ trợ hiệu ứng chữ kiểu Canva (đổ bóng, nổi khối, viền, gradient, 3D).
                    </p>
                  </div>

                  <div className="space-y-3">
                    <label className="block">
                      <span className="mb-1 block text-xs font-medium text-ink-2">Thử nhập tên của bạn lên thiệp</span>
                      <input
                        value={guestName}
                        onFocus={stopAuto}
                        onChange={(e) => {
                          stopAuto();
                          setGuestName(e.target.value);
                        }}
                        maxLength={32}
                        className={cx(
                          "h-10 w-full rounded-xl border bg-canvas px-3.5 text-sm text-ink outline-none transition focus:border-brand focus:bg-white focus:ring-4 focus:ring-brand/10",
                          typingField === "name" ? "border-brand bg-white ring-4 ring-brand/15" : "border-line",
                        )}
                      />
                    </label>
                    <label className="block">
                      <span className="mb-1 block text-xs font-medium text-ink-2">Chức danh / Phòng ban</span>
                      <input
                        value={guestRole}
                        onFocus={stopAuto}
                        onChange={(e) => {
                          stopAuto();
                          setGuestRole(e.target.value);
                        }}
                        maxLength={40}
                        className={cx(
                          "h-10 w-full rounded-xl border bg-canvas px-3.5 text-sm text-ink outline-none transition focus:border-brand focus:bg-white focus:ring-4 focus:ring-brand/10",
                          typingField === "role" ? "border-brand bg-white ring-4 ring-brand/15" : "border-line",
                        )}
                      />
                    </label>
                  </div>

                  <div>
                    <div className="mb-2 text-xs font-medium text-ink-3">Hiệu ứng chữ trực tiếp</div>
                    <div className="flex flex-wrap gap-1.5">
                      {TEXT_STYLES.map((st, i) => (
                        <button
                          key={st.id}
                          type="button"
                          onClick={() => {
                            stopAuto();
                            setTextStyleIdx(i);
                          }}
                          className={cx(
                            "cursor-pointer rounded-full border px-3 py-1.5 text-xs font-medium transition",
                            textStyleIdx === i ? "border-ink bg-ink text-white" : "border-line bg-canvas text-ink-2 hover:bg-white",
                          )}
                        >
                          {st.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="mt-6 border-t border-line-subtle pt-5">
                  <Link href={ctaHref} className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-ink px-5 text-sm font-medium text-white transition hover:bg-ink-2">
                    Tạo thiệp mời cho sự kiện của bạn <ArrowRight className="size-4" />
                  </Link>
                </div>
              </div>
            </div>
          )}

          {tab === "ai" && (
            <div className="grid min-w-0 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
              <div className="flex min-w-0 flex-col justify-between border-b border-line p-6 sm:p-8 lg:border-b-0 lg:border-r">
                <div className="space-y-5">
                  <div>
                    <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand">
                      <Sparkles className="size-3.5" /> Mới trên v2 · AI Campaign Architect
                    </div>
                    <h3 className="mt-1 text-xl font-bold tracking-[-0.02em] text-ink">
                      Mô tả sự kiện bằng 1 câu — AI dựng xong cả chiến dịch
                    </h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-ink-2">
                      Học hỏi từ trải nghiệm tự động hoá của hệ sinh thái GODA: không cần ngồi chỉnh từng ô màu, font chữ hay nghĩ caption.
                    </p>
                  </div>

                  <div>
                    <div className="mb-2 text-xs font-medium text-ink-3">Chọn nhanh 1 kịch bản mẫu để xem AI xử lý:</div>
                    <div className="flex flex-wrap gap-2">
                      {AI_SCENARIOS.map((sc, i) => (
                        <button
                          key={sc.id}
                          type="button"
                          onClick={() => {
                            stopAuto();
                            setAiIdx(i);
                          }}
                          className={cx(
                            "cursor-pointer rounded-xl border px-3 py-2 text-xs font-medium transition",
                            aiIdx === i ? "border-brand bg-brand-50/60 text-brand" : "border-line bg-canvas text-ink-2 hover:bg-white",
                          )}
                        >
                          {sc.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="rounded-2xl border border-line bg-canvas p-4">
                    <div className="text-[11px] font-medium text-ink-3">Yêu cầu của ban tổ chức</div>
                    <p className="mt-1.5 text-sm leading-relaxed text-ink">“{aiScene.prompt}”</p>
                  </div>

                  <ul className="space-y-2">
                    {aiScene.steps.map((step) => (
                      <li key={step} className="flex items-start gap-2.5 text-xs text-ink-2">
                        <span className="mt-0.5 grid size-4 shrink-0 place-items-center rounded-full bg-ok/15 text-ok">
                          <Check className="size-2.5" />
                        </span>
                        <span>{step}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-6 border-t border-line-subtle pt-5">
                  <Link href={ctaHref} className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-brand px-5 text-sm font-medium text-white transition hover:bg-brand-600">
                    Thử AI tạo chiến dịch ngay <ArrowRight className="size-4" />
                  </Link>
                </div>
              </div>

              {/* Generated campaign live card */}
              <div className="flex flex-col justify-center bg-surface-2 p-6 sm:p-8">
                <div
                  className="overflow-hidden rounded-[22px] border border-black/10 p-6 shadow-lift transition-colors duration-300"
                  style={{ background: aiScene.palette[2], color: aiScene.palette[3] }}
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] opacity-80">
                    <span className="rounded-full bg-black/15 px-2.5 py-0.5 font-medium backdrop-blur">
                      Mẫu: {aiScene.template}
                    </span>
                    <div className="flex items-center gap-1">
                      {aiScene.palette.map((hex) => (
                        <span key={hex} className="size-3.5 rounded-full border border-white/40" style={{ background: hex }} />
                      ))}
                    </div>
                  </div>

                  <h4 className="mt-5 text-2xl font-bold leading-tight tracking-tight">{aiScene.headline}</h4>
                  <p className="mt-2.5 text-sm leading-relaxed opacity-80">{aiScene.subheadline}</p>
                  <div className="mt-3 text-xs font-semibold" style={{ color: aiScene.id === "kickoff" ? aiScene.palette[0] : aiScene.palette[1] }}>
                    {aiScene.hashtag}
                  </div>

                  <div className="mt-6 flex items-center justify-between gap-3 rounded-xl bg-black/10 p-3 backdrop-blur-sm">
                    <span className="text-xs opacity-80">Sẵn sàng xuất bản & chia sẻ QR</span>
                    <span
                      className="rounded-lg px-3.5 py-2 text-xs font-semibold text-white"
                      style={{ background: aiScene.palette[0] }}
                    >
                      {aiScene.cta}
                    </span>
                  </div>
                </div>
                <p className="mt-3 text-center text-xs text-ink-3">
                  Ngoài ra trong trình chỉnh sửa v2 còn có nút <b>Tự phối màu từ frame</b> chỉ với 1 chạm.
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
