"use client";
import { useState } from "react";
import Link from "next/link";
import {
  ArrowRight, BarChart3, Camera, Code2, ExternalLink, Globe, Heart, Link2, Menu, Palette, ScanFace, ShieldCheck, Sparkles, Users, Wand2, X, Zap,
} from "lucide-react";
import { cx, Logo } from "@/components/ui";
import { InteractiveDemo } from "./InteractiveDemo";
import { UseCasesSection } from "./UseCasesSection";
import { PricingSection } from "./PricingSection";
import { CommunitySection } from "./CommunitySection";
import type { FeatureIcon, HomeSection, SiteSettings } from "@/lib/siteTypes";
import type { PlanDef } from "@/lib/features";
import type { CommunityFeed } from "@/lib/community";
import type { CommunityStarter } from "@/lib/communityStarters";

export const ICONS: Record<FeatureIcon, typeof ScanFace> = {
  "scan-face": ScanFace, wand: Wand2, shield: ShieldCheck, palette: Palette, sparkles: Sparkles, chart: BarChart3,
  globe: Globe, code: Code2, users: Users, heart: Heart, zap: Zap, camera: Camera,
};

function Highlight({ text, word }: { text: string; word: string }) {
  if (!word || !text.includes(word)) return <>{text}</>;
  const [a, ...rest] = text.split(word);
  return (
    <>
      {a}
      <span className="text-brand">{word}</span>
      {rest.join(word)}
    </>
  );
}

function ViewfinderCorners({ className = "border-ink/25" }: { className?: string }) {
  return (
    <>
      <span aria-hidden className={cx("pointer-events-none absolute left-3 top-3 size-3.5 rounded-tl-[2px] border-l-[1.5px] border-t-[1.5px]", className)} />
      <span aria-hidden className={cx("pointer-events-none absolute right-3 top-3 size-3.5 rounded-tr-[2px] border-r-[1.5px] border-t-[1.5px]", className)} />
      <span aria-hidden className={cx("pointer-events-none absolute bottom-3 left-3 size-3.5 rounded-bl-[2px] border-b-[1.5px] border-l-[1.5px]", className)} />
      <span aria-hidden className={cx("pointer-events-none absolute bottom-3 right-3 size-3.5 rounded-br-[2px] border-b-[1.5px] border-r-[1.5px]", className)} />
    </>
  );
}

/**
 * Homepage rendered from the Super Admin's settings.
 * `editable` (admin preview iframe): hover outlines + click selects the section in the editor.
 */
export type PortalCampaign = { slug: string; title: string; type: string; href: string; image: string };

export function HomeView({
  site,
  loggedIn,
  userId,
  plans = [],
  communityFeed,
  starters,
  editable,
  selected,
  scope = "platform",
  campaigns = [],
  signupOpen = true,
}: {
  site: SiteSettings;
  loggedIn: boolean;
  userId?: string;
  plans?: PlanDef[];
  communityFeed?: CommunityFeed;
  starters?: CommunityStarter[];
  editable?: boolean;
  selected?: string | null;
  scope?: "platform" | "portal";
  campaigns?: PortalCampaign[];
  signupOpen?: boolean;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const portal = scope === "portal";
  const brand = {
    name: site.brand.name,
    logoUrl: site.brand.logoUrl,
    slogan: site.brand.slogan,
    showNameWithLogo: site.brand.showNameWithLogo,
  };
  const navLinks = (site.nav || []).filter((n) => n.label.trim() && n.href.trim());
  const pick = (id: string) => (e: React.MouseEvent) => {
    if (!editable) return;
    e.preventDefault();
    e.stopPropagation();
    window.parent?.postMessage({ type: "goda:site-select", id }, location.origin);
  };
  const wrap = (s: HomeSection, children: React.ReactNode, className?: string) => (
    <section
      key={s.id}
      data-section={s.id}
      onClickCapture={editable ? pick(s.id) : undefined}
      className={cx(className, editable && "relative cursor-pointer outline-2 outline-offset-[-2px] transition hover:outline hover:outline-brand/60", editable && selected === s.id && "outline outline-brand")}
    >
      {editable && <span className={cx("pointer-events-none absolute left-3 top-3 z-20 rounded-md bg-brand px-2 py-0.5 text-[11px] font-semibold text-white transition", selected === s.id ? "opacity-100" : "opacity-0")}>Đang sửa</span>}
      {children}
    </section>
  );
  const href = (primary: boolean) => (portal ? "#campaigns" : primary ? (loggedIn ? "/dashboard/new" : signupOpen ? "/register" : "/login") : "#demo");

  return (
    <div className="min-h-dvh overflow-x-hidden bg-canvas text-ink">
      <header
        data-section="__brand"
        onClickCapture={editable ? pick("__brand") : undefined}
        className={cx("sticky top-0 z-30 border-b border-line/80 bg-canvas/85 backdrop-blur-xl", editable && "cursor-pointer hover:outline hover:outline-2 hover:outline-brand/60", editable && selected === "__brand" && "outline outline-2 outline-brand")}
      >
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-6">
            <Logo brand={brand} />
            {navLinks.length > 0 && (
              <div className="hidden items-center gap-1 md:flex">
                {navLinks.map((item, idx) => (
                  <a
                    key={idx}
                    href={editable ? undefined : item.href}
                    target={item.newTab ? "_blank" : undefined}
                    rel={item.newTab ? "noopener noreferrer" : undefined}
                    className="inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-sm font-medium text-ink-2 transition hover:bg-ink/[0.045] hover:text-ink"
                  >
                    {item.label}
                    {item.newTab && <ExternalLink className="size-3 opacity-55" />}
                  </a>
                ))}
              </div>
            )}
          </div>
          <div className="flex items-center gap-2">
            <nav className="hidden items-center gap-2 md:flex">
              {portal ? (
                campaigns.length > 0 && (
                  <a href="#campaigns" className="inline-flex h-9 items-center rounded-xl bg-ink px-4 text-sm font-medium text-white transition hover:bg-ink-2">
                    Tạo ảnh ngay
                  </a>
                )
              ) : loggedIn ? (
                <Link href="/dashboard" className="inline-flex h-9 items-center rounded-xl bg-ink px-4 text-sm font-medium text-white transition hover:bg-ink-2">
                  Vào Dashboard
                </Link>
              ) : (
                <>
                  <Link href="/login" className="inline-flex h-9 items-center rounded-xl px-3.5 text-sm font-medium text-ink-2 transition hover:bg-ink/[0.045] hover:text-ink">
                    Đăng nhập
                  </Link>
                  {signupOpen && (
                    <Link href="/register" className="inline-flex h-9 items-center rounded-xl bg-ink px-4 text-sm font-medium text-white transition hover:bg-ink-2">
                      Dùng miễn phí
                    </Link>
                  )}
                </>
              )}
            </nav>

            {/* Mobile primary CTA + 3-bar hamburger button */}
            <div className="flex items-center gap-1.5 md:hidden">
              {!portal && (
                loggedIn ? (
                  <Link href="/dashboard" className="inline-flex h-9 items-center rounded-xl bg-ink px-3 text-xs font-medium text-white">
                    Dashboard
                  </Link>
                ) : (
                  <Link href={signupOpen ? "/register" : "/login"} className="inline-flex h-9 items-center rounded-xl bg-ink px-3 text-xs font-medium text-white">
                    {signupOpen ? "Dùng miễn phí" : "Đăng nhập"}
                  </Link>
                )
              )}
              <button
                type="button"
                aria-label={menuOpen ? "Đóng menu" : "Mở menu"}
                aria-expanded={menuOpen}
                onClick={() => setMenuOpen((v) => !v)}
                className="grid size-9 cursor-pointer place-items-center rounded-xl border border-line bg-white text-ink transition hover:bg-surface-2"
              >
                {menuOpen ? <X className="size-5" /> : <Menu className="size-5" />}
              </button>
            </div>
          </div>
        </div>

        {/* Mobile slide-down menu */}
        {menuOpen && (
          <div className="border-t border-line bg-white px-4 pb-4 pt-2 shadow-lift md:hidden">
            <div className="flex flex-col gap-1">
              {navLinks.map((item, idx) => (
                <a
                  key={idx}
                  href={editable ? undefined : item.href}
                  target={item.newTab ? "_blank" : undefined}
                  rel={item.newTab ? "noopener noreferrer" : undefined}
                  onClick={() => setMenuOpen(false)}
                  className="flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium text-ink transition hover:bg-canvas"
                >
                  <span>{item.label}</span>
                  {item.newTab && <ExternalLink className="size-3.5 text-ink-3" />}
                </a>
              ))}
              {navLinks.length > 0 && <div className="my-1.5 border-t border-line-subtle" />}
              {portal ? (
                campaigns.length > 0 && (
                  <a
                    href="#campaigns"
                    onClick={() => setMenuOpen(false)}
                    className="inline-flex h-10 items-center justify-center rounded-xl bg-ink px-4 text-sm font-medium text-white"
                  >
                    Tạo ảnh ngay
                  </a>
                )
              ) : loggedIn ? (
                <Link
                  href="/dashboard"
                  onClick={() => setMenuOpen(false)}
                  className="inline-flex h-10 items-center justify-center rounded-xl bg-ink px-4 text-sm font-medium text-white"
                >
                  Vào Dashboard
                </Link>
              ) : (
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <Link
                    href="/login"
                    onClick={() => setMenuOpen(false)}
                    className="inline-flex h-10 items-center justify-center rounded-xl border border-line bg-canvas text-sm font-medium text-ink"
                  >
                    Đăng nhập
                  </Link>
                  {signupOpen && (
                    <Link
                      href="/register"
                      onClick={() => setMenuOpen(false)}
                      className="inline-flex h-10 items-center justify-center rounded-xl bg-ink text-sm font-medium text-white"
                    >
                      Dùng miễn phí
                    </Link>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </header>

      {site.home.sections.filter((s) => s.visible).map((s) => {
        switch (s.type) {
          case "hero":
            return (
              <div key={s.id}>
                {wrap(
                  s,
                  <>
                    <div
                      aria-hidden
                      className="studio-grid pointer-events-none absolute inset-0 -z-10"
                      style={{ maskImage: "radial-gradient(75% 65% at 50% 35%, black 35%, transparent 100%)", WebkitMaskImage: "radial-gradient(75% 65% at 50% 35%, black 35%, transparent 100%)" }}
                    />
                    <div className="mx-auto grid max-w-6xl items-center gap-12 px-5 pb-20 pt-14 sm:px-6 lg:grid-cols-[1.12fr_0.88fr] lg:gap-16 lg:pb-24 lg:pt-20">
                      <div className="animate-in">
                        {s.badge && (
                          <span className="inline-flex items-center gap-2 rounded-full border border-line bg-white px-3 py-1 text-xs font-medium text-ink-2 shadow-[0_1px_2px_rgb(17_17_16/.04)]">
                            <span className="size-1.5 rounded-full bg-brand" />
                            {s.badge}
                          </span>
                        )}
                        <h1 className="mt-6 text-[38px] font-bold leading-[1.06] tracking-[-0.032em] text-ink sm:text-[52px] lg:text-[56px]">
                          <Highlight text={s.title} word={s.highlight} />
                        </h1>
                        {s.subtitle && (
                          <p className="mt-5 max-w-[46ch] text-[16.5px] leading-[1.65] text-ink-2 sm:text-[17.5px]">
                            {s.subtitle}
                          </p>
                        )}
                        <div className="mt-8 flex flex-wrap items-center gap-3">
                          {s.ctaPrimary && (
                            <Link
                              href={href(true)}
                              className="inline-flex h-12 items-center gap-2 rounded-xl bg-brand px-6 text-[15px] font-medium text-white shadow-[0_1px_1px_rgb(0_0_0/.08),0_10px_24px_-10px_color-mix(in_oklab,var(--color-brand)_68%,transparent)] transition hover:bg-brand-600 active:scale-[.985]"
                            >
                              {s.ctaPrimary} <ArrowRight className="size-4" />
                            </Link>
                          )}
                          {s.ctaSecondary && (
                            <a
                              href={href(false)}
                              className="inline-flex h-12 items-center rounded-xl border border-line bg-white px-5 text-[15px] font-medium text-ink shadow-[0_1px_2px_rgb(17_17_16/.04)] transition hover:border-ink-3/45 hover:bg-surface-2/40"
                            >
                              {s.ctaSecondary}
                            </a>
                          )}
                        </div>
                        <div className="mt-9 flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-line/80 pt-5 text-[13px] text-ink-3">
                          <span className="flex items-center gap-2">
                            <ShieldCheck className="size-4 text-ok" />
                            {portal ? "Ảnh xử lý ngay trên máy bạn" : "Ảnh xử lý tại chỗ, không lưu server"}
                          </span>
                          <span className="flex items-center gap-2">
                            <Users className="size-4 text-ink-2" />
                            Mở bằng link, không cần cài app
                          </span>
                        </div>
                      </div>

                      <div className="relative mx-auto w-full max-w-[430px] animate-pop">
                        {s.image || (portal && campaigns[0]) ? (
                          <div className="relative rounded-[28px] border border-line bg-white p-3 shadow-lift">
                            <ViewfinderCorners className="border-ink/20" />
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={s.image || campaigns[0].image} alt="" className="w-full rounded-[20px] bg-surface-2 object-cover" />
                          </div>
                        ) : (
                          <div className="relative rounded-[28px] border border-line bg-white p-4 shadow-lift">
                            <div className="flex items-center justify-between gap-2 pb-3.5">
                              <div className="flex items-center gap-2 rounded-full border border-line bg-canvas px-3 py-1 text-[11.5px] font-medium text-ink-2">
                                <span className="size-1.5 rounded-full bg-ok" />
                                <span>frame.congty.vn/year-end-2026</span>
                              </div>
                              <span className="grid size-7 place-items-center rounded-full border border-line bg-canvas text-ink-3">
                                <Link2 className="size-3.5" />
                              </span>
                            </div>

                            <div className="relative overflow-hidden rounded-[20px] border border-line-subtle bg-surface-2 p-6">
                              <ViewfinderCorners className="border-ink/25" />
                              <div className="relative mx-auto aspect-square w-[84%] overflow-hidden rounded-full bg-gradient-to-b from-stone-200 to-stone-300 shadow-[inset_0_2px_10px_rgb(17_17_16/.08)]">
                                <div className="absolute inset-x-[21%] bottom-0 top-[46%] rounded-t-[48%] bg-gradient-to-b from-stone-400/90 to-stone-500" />
                                <div className="absolute left-1/2 top-[17%] size-[32%] -translate-x-1/2 rounded-full bg-gradient-to-b from-stone-300 to-stone-400" />
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img src="/samples/avatar-ring.svg" alt="Frame mẫu" className="absolute inset-0 size-full" />
                              </div>
                              <div className="mt-4 flex items-center justify-center gap-1.5 text-[11px] font-medium text-ink-3">
                                <ScanFace className="size-3.5 text-brand" />
                                <span>Tự động căn khuôn mặt 1:1</span>
                              </div>
                            </div>

                            <div className="mt-3.5 grid grid-cols-3 gap-2 text-center text-[11.5px] font-medium text-ink-2">
                              {[
                                { icon: ScanFace, label: "Căn mặt AI" },
                                { icon: Wand2, label: "Tách nền" },
                                { icon: Sparkles, label: "Hiệu ứng chữ" },
                              ].map((x) => (
                                <span key={x.label} className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-line bg-canvas px-2 py-2">
                                  <x.icon className="size-3.5 text-ink-3" />
                                  {x.label}
                                </span>
                              ))}
                            </div>
                            <div className="mt-3 flex h-11 items-center justify-center rounded-xl bg-ink text-sm font-medium text-white">
                              Tải ảnh & chia sẻ
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </>,
                  "relative",
                )}
              </div>
            );
          case "demo":
            return wrap(
              s,
              <InteractiveDemo
                ctaHref={href(true)}
                badge={s.badge}
                title={s.title}
                subtitle={s.subtitle}
                campaigns={s.campaigns}
                embedHeight={s.embedHeight}
              />,
            );
          case "steps":
            return wrap(
              s,
              <div id={s.id === "how" ? "how" : undefined} className="mx-auto max-w-6xl px-5 py-16 sm:px-6 lg:py-20">
                {s.title && <h2 className="mb-10 max-w-xl text-2xl font-bold tracking-[-0.025em] sm:text-3xl">{s.title}</h2>}
                <div className={cx("grid gap-10", s.items.length >= 3 ? "md:grid-cols-3" : "md:grid-cols-2")}>
                  {s.items.map((it, i) => (
                    <div key={i} className="border-t border-line pt-6">
                      <div className="text-xs font-semibold tabular-nums text-brand">{String(i + 1).padStart(2, "0")}</div>
                      <h3 className="mt-3 text-lg font-semibold tracking-[-0.015em] text-ink">{it.title}</h3>
                      <p className="mt-2 max-w-[34ch] text-[14.5px] leading-relaxed text-ink-2">{it.desc}</p>
                    </div>
                  ))}
                </div>
              </div>,
              "border-y border-line bg-white",
            );
          case "usecases":
            return wrap(
              s,
              <UseCasesSection badge={s.badge} title={s.title} items={s.items} metrics={s.metrics} />,
            );
          case "features":
            return wrap(
              s,
              <div className="mx-auto max-w-6xl px-5 py-20 sm:px-6 lg:py-24">
                {s.title && (
                  <h2 className="max-w-2xl text-2xl font-bold leading-[1.15] tracking-[-0.028em] text-ink sm:text-[36px]">
                    {s.title}
                  </h2>
                )}
                <div className="mt-12 grid gap-px overflow-hidden rounded-[22px] border border-line bg-line sm:grid-cols-2 lg:grid-cols-3">
                  {s.items.map((f, i) => {
                    const I = ICONS[f.icon] ?? Sparkles;
                    return (
                      <div key={i} className="group bg-white p-7 transition-colors hover:bg-canvas/70 sm:p-8">
                        <span className="grid size-10 place-items-center rounded-xl border border-line bg-canvas text-ink transition-colors group-hover:border-brand/30 group-hover:bg-brand-50 group-hover:text-brand">
                          <I className="size-[18px]" />
                        </span>
                        <h3 className="mt-5 text-[16px] font-semibold tracking-[-0.01em] text-ink">{f.title}</h3>
                        <p className="mt-2 text-[14px] leading-relaxed text-ink-2">{f.desc}</p>
                      </div>
                    );
                  })}
                </div>
              </div>,
            );
          case "community":
            if (portal) return null;
            return wrap(
              s,
              <CommunitySection
                badge={s.badge}
                title={s.title}
                subtitle={s.subtitle}
                defaultSort={s.defaultSort}
                limit={s.limit}
                initialFeed={communityFeed}
                starters={starters}
                editable={editable}
              />,
            );
          case "pricing":
            if (portal) return null;
            return wrap(
              s,
              <PricingSection
                cfg={s}
                plans={plans}
                loggedIn={loggedIn}
                userId={userId}
                signupOpen={signupOpen}
                editable={editable}
              />,
            );
          case "cta":
            return wrap(
              s,
              <div className="mx-auto max-w-6xl px-5 pb-20 sm:px-6 lg:pb-24">
                <div className="relative overflow-hidden rounded-[28px] bg-ink px-8 py-14 text-white sm:px-14 sm:py-16">
                  <div aria-hidden className="studio-grid-dark pointer-events-none absolute inset-0 opacity-70" />
                  <ViewfinderCorners className="border-white/25" />
                  <div className="relative flex flex-col items-start justify-between gap-8 lg:flex-row lg:items-end">
                    <div className="max-w-xl">
                      <h2 className="text-2xl font-bold leading-[1.15] tracking-[-0.025em] sm:text-4xl">{s.title}</h2>
                      {s.desc && <p className="mt-3.5 text-[15.5px] leading-relaxed text-white/65">{s.desc}</p>}
                    </div>
                    {s.button && (
                      <Link
                        href={href(true)}
                        className="inline-flex h-12 shrink-0 items-center gap-2 rounded-xl bg-white px-6 text-[15px] font-medium text-ink transition hover:bg-surface-2 active:scale-[.985]"
                      >
                        {s.button} <ArrowRight className="size-4" />
                      </Link>
                    )}
                  </div>
                </div>
              </div>,
            );
          case "campaigns":
            if (!portal) return null;
            return wrap(
              s,
              <div id="campaigns" className="mx-auto max-w-6xl scroll-mt-20 px-5 py-16 sm:px-6 lg:py-20">
                {s.title && <h2 className="text-2xl font-bold tracking-[-0.025em] sm:text-3xl">{s.title}</h2>}
                {s.subtitle && <p className="mt-2 max-w-[54ch] text-ink-2">{s.subtitle}</p>}
                {campaigns.length === 0 ? (
                  <p className="mt-8 rounded-2xl border border-dashed border-line bg-white p-10 text-center text-sm text-ink-3">Chưa có chiến dịch nào đang mở.</p>
                ) : (
                  <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                    {campaigns.map((c) => (
                      <a key={c.slug} href={editable ? undefined : c.href} className="group overflow-hidden rounded-2xl border border-line bg-white shadow-soft transition hover:border-ink-3/35 hover:shadow-lift">
                        <div className="overflow-hidden bg-surface-2">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={c.image} alt="" loading="lazy" className="aspect-[1200/630] w-full object-cover transition duration-500 group-hover:scale-[1.03]" />
                        </div>
                        <div className="flex items-center justify-between gap-3 p-4">
                          <div className="min-w-0">
                            <div className="text-xs font-medium text-brand">{c.type === "invitation" ? "Thiệp mời" : "Frame avatar"}</div>
                            <div className="mt-0.5 truncate font-semibold text-ink">{c.title}</div>
                          </div>
                          <ArrowRight className="size-4 shrink-0 text-ink-3 transition group-hover:translate-x-0.5 group-hover:text-ink" />
                        </div>
                      </a>
                    ))}
                  </div>
                )}
              </div>,
            );
          case "text":
            return wrap(
              s,
              <div className="mx-auto max-w-3xl px-5 py-16 sm:px-6">
                {s.title && <h2 className="text-2xl font-bold tracking-[-0.025em] sm:text-3xl">{s.title}</h2>}
                <div className="mt-4 whitespace-pre-line text-[16.5px] leading-[1.7] text-ink-2">{s.body}</div>
              </div>,
            );
        }
      })}

      <footer
        data-section="__footer"
        onClickCapture={editable ? pick("__footer") : undefined}
        className={cx("border-t border-line bg-white/60 py-8 text-sm text-ink-3", editable && "cursor-pointer hover:outline hover:outline-2 hover:outline-brand/60", editable && selected === "__footer" && "outline outline-2 outline-brand")}
      >
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-5 sm:flex-row sm:px-6">
          <Logo brand={brand} className="scale-90 opacity-90" />
          <p className="text-center text-[13px] sm:text-right">{site.footer.replace("{year}", String(new Date().getFullYear()))}</p>
        </div>
      </footer>
    </div>
  );
}
