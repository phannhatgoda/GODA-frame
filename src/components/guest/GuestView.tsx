"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ExternalLink } from "lucide-react";
import { DEFAULT_DESIGN, DEFAULT_LANDING, FONTS, type CampaignPublic, type FontId, type Theme, type Variant } from "@/lib/types";
import { FrameStudio } from "./FrameStudio";
import { EventInfoCard, LiveActivityToast, LiveCountBadge, QuickShareBar, useCampaignPulse } from "./LandingExtras";
import { cx } from "../ui";
import { isDark } from "@/lib/color";

function visitorId() {
  try {
    let v = localStorage.getItem("goda_vid");
    if (!v) {
      v = crypto.randomUUID().replace(/-/g, "").slice(0, 20);
      localStorage.setItem("goda_vid", v);
    }
    return v;
  } catch {
    return "anon";
  }
}

function sourceOf(embed?: boolean) {
  const q = new URLSearchParams(location.search);
  const s = q.get("utm_source") || q.get("src") || q.get("ref");
  if (s) return s.slice(0, 60);
  if (embed) return "embed";
  try {
    if (document.referrer) {
      const h = new URL(document.referrer).hostname.replace(/^www\./, "");
      if (h !== location.hostname) {
        if (/facebook|fb\./.test(h)) return "facebook";
        if (/zalo/.test(h)) return "zalo";
        if (/linkedin|lnkd/.test(h)) return "linkedin";
        if (/google/.test(h)) return "google";
        return h;
      }
    }
  } catch {}
  return /Zalo/i.test(navigator.userAgent) ? "zalo" : /FBAN|FBAV|FB_IAB/i.test(navigator.userAgent) ? "facebook" : "";
}

/** Background for the page, from template + bgStyle. */
function background(t: Theme): React.CSSProperties {
  const { background: bg, primary: p, secondary: s } = t;
  switch (t.bgStyle) {
    case "gradient":
      return { background: `linear-gradient(155deg, ${bg} 0%, ${p} 55%, ${s} 100%)` };
    case "mesh":
      return {
        background: `radial-gradient(60% 50% at 10% 0%, ${p}55, transparent 70%), radial-gradient(50% 45% at 100% 30%, ${s}66, transparent 70%), radial-gradient(60% 50% at 30% 100%, ${p}33, transparent 70%), ${bg}`,
      };
    case "image":
      return t.coverUrl
        ? (() => {
            const a = Math.round(((t.design?.overlay ?? 45) / 100) * 255).toString(16).padStart(2, "0");
            return { backgroundImage: `linear-gradient(${bg}${a}, ${bg}${a}), url(${JSON.stringify(t.coverUrl).slice(1, -1)})`, backgroundSize: "cover", backgroundPosition: "center", backgroundColor: bg };
          })()
        : { background: bg };
    default:
      return { background: bg };
  }
}

interface Skin {
  surface: string;
  headline: string;
  eyebrow?: string;
  decor?: React.ReactNode;
  pageClass?: string;
}

function skinFor(t: Theme, type: string, dark: boolean): Skin {
  const glassSurface = dark
    ? "bg-white/[0.09] ring-1 ring-white/15 shadow-[0_12px_36px_rgba(0,0,0,0.22)] backdrop-blur-2xl"
    : "bg-white/80 ring-1 ring-black/[0.06] shadow-[0_8px_28px_rgba(17,17,16,0.06)] backdrop-blur-2xl";
  switch (t.template) {
    case "bold":
      return {
        surface: dark ? "bg-white/10 ring-1 ring-white/12 backdrop-blur-xl" : "bg-white shadow-lift ring-1 ring-black/[0.06]",
        headline: "font-bold tracking-[-0.03em]",
        decor: (
          <div
            className="pointer-events-none absolute inset-x-0 top-0 h-[38%] overflow-hidden lg:inset-y-0 lg:left-0 lg:h-auto lg:w-[440px]"
            style={{
              background: t.coverUrl
                ? `linear-gradient(180deg, rgba(0,0,0,.38), rgba(0,0,0,.52)), url(${JSON.stringify(t.coverUrl).slice(1, -1)}) center/cover`
                : `linear-gradient(145deg, ${t.primary} 0%, color-mix(in oklab, ${t.primary} 72%, ${t.secondary}) 100%)`,
            }}
          >
            <div className="studio-grid-dark absolute inset-0 opacity-45" />
          </div>
        ),
        pageClass: "bold-skin",
      };
    case "glass":
      return {
        surface: "bg-white/[0.14] ring-1 ring-white/30 shadow-[0_12px_40px_rgba(0,0,0,0.16)] backdrop-blur-2xl text-white",
        headline: "font-bold tracking-[-0.025em] drop-shadow-[0_2px_12px_rgba(0,0,0,0.15)]",
        decor: (
          <div
            className="pointer-events-none absolute inset-0 opacity-35"
            style={{ background: "radial-gradient(65% 55% at 50% 0%, rgba(255,255,255,0.45), transparent 70%)" }}
          />
        ),
      };
    case "festive":
      return {
        surface: "bg-black/25 ring-1 ring-white/15 shadow-[0_14px_38px_rgba(0,0,0,0.28)] backdrop-blur-xl",
        headline: "font-bold tracking-[-0.02em]",
        eyebrow: type === "invitation" ? "Trân trọng kính mời" : "Cùng chung vui",
        decor: (
          <>
            <div
              className="pointer-events-none absolute inset-0"
              style={{ background: `radial-gradient(60% 50% at 50% 25%, ${t.secondary}24, transparent 70%)` }}
            />
            <div
              className="pointer-events-none absolute inset-3 rounded-[calc(var(--r)*0.9)] border lg:inset-5"
              style={{ borderColor: t.secondary + "45" }}
            />
            <div
              className="pointer-events-none absolute inset-5 rounded-[calc(var(--r)*0.75)] border lg:inset-7"
              style={{ borderColor: t.secondary + "22" }}
            />
          </>
        ),
      };
    case "mono":
      return {
        surface: dark ? "bg-white/[0.06] ring-1 ring-white/20 backdrop-blur-md" : "bg-white ring-1 ring-black/15 shadow-[0_6px_24px_rgba(0,0,0,0.05)]",
        headline: "font-bold tracking-[-0.035em]",
        eyebrow: type === "invitation" ? "Thư mời" : "Frame",
        decor: <div className={cx("pointer-events-none absolute inset-0 opacity-60", dark ? "studio-grid-dark" : "studio-grid")} />,
      };
    case "studio":
      return {
        surface: "bg-white/[0.065] ring-1 ring-white/12 shadow-[0_18px_44px_rgba(0,0,0,0.38)] backdrop-blur-2xl",
        headline: "font-bold tracking-[-0.03em]",
        eyebrow: type === "invitation" ? "Thư mời" : "Studio Frame",
        decor: (
          <>
            <div className="studio-grid-dark pointer-events-none absolute inset-0 opacity-65" />
            <div
              className="pointer-events-none absolute inset-0"
              style={{ background: `radial-gradient(55% 45% at 50% 0%, ${t.primary}28, transparent 70%)` }}
            />
            <span className="pointer-events-none absolute left-5 top-5 size-4 border-l border-t border-white/25 lg:left-8 lg:top-8" />
            <span className="pointer-events-none absolute right-5 top-5 size-4 border-r border-t border-white/25 lg:right-8 lg:top-8" />
            <span className="pointer-events-none absolute bottom-5 left-5 size-4 border-b border-l border-white/25 lg:bottom-8 lg:left-8" />
            <span className="pointer-events-none absolute bottom-5 right-5 size-4 border-b border-r border-white/25 lg:bottom-8 lg:right-8" />
          </>
        ),
      };
    case "paper":
      return {
        surface: dark ? "bg-white/10 ring-1 ring-white/12 backdrop-blur-xl" : "bg-white/85 ring-1 ring-black/[0.08] shadow-[0_8px_28px_rgba(42,26,16,0.06)] backdrop-blur-xl",
        headline: "font-semibold tracking-[-0.015em]",
        eyebrow: type === "invitation" ? "Trân trọng kính mời" : "Cùng tham gia",
        decor: (
          <>
            <div className="pointer-events-none absolute inset-3 rounded-[calc(var(--r)*.8)] border lg:inset-5" style={{ borderColor: t.primary + "38" }} />
            <div className="pointer-events-none absolute inset-4 rounded-[calc(var(--r)*.7)] border lg:inset-7" style={{ borderColor: t.primary + "1c" }} />
          </>
        ),
      };
    case "neon":
      return {
        surface: "bg-black/45 ring-1 ring-white/18 shadow-[0_14px_40px_rgba(0,0,0,0.45)] backdrop-blur-2xl",
        headline: "font-bold tracking-[-0.03em]",
        decor: (
          <>
            <div className="studio-grid-dark pointer-events-none absolute inset-0 opacity-50" />
            <div className="pointer-events-none absolute -left-24 top-8 size-[380px] rounded-full opacity-28 blur-[120px]" style={{ background: t.primary }} />
            <div className="pointer-events-none absolute -right-24 bottom-0 size-[380px] rounded-full opacity-25 blur-[120px]" style={{ background: t.secondary }} />
          </>
        ),
      };
    default:
      return {
        surface: glassSurface,
        headline: "font-bold tracking-[-0.028em]",
        decor: (
          <div
            className="pointer-events-none absolute inset-0"
            style={{ background: `radial-gradient(60% 45% at 50% 0%, ${t.primary}18, transparent 70%)` }}
          />
        ),
      };
  }
}

const SURFACES = {
  glass: (dark: boolean) => (dark ? "bg-white/10 ring-1 ring-white/15 backdrop-blur-xl" : "bg-white/70 ring-1 ring-black/5 backdrop-blur-xl"),
  solid: (dark: boolean) => (dark ? "bg-neutral-900 ring-1 ring-white/10" : "bg-white shadow-soft ring-1 ring-black/5"),
  outline: (dark: boolean) => (dark ? "ring-1 ring-white/40" : "ring-1 ring-black/30"),
  none: () => "",
};

export function GuestView({ campaign, variants, poweredBy, preview, embed, canCustomCss }: { campaign: CampaignPublic; variants: Variant[]; poweredBy: boolean; preview?: boolean; embed?: boolean; canCustomCss?: boolean }) {
  const t = campaign.theme;
  const ds = { ...DEFAULT_DESIGN, ...t.design };
  const landing = { ...DEFAULT_LANDING, ...(t.landing || {}) };
  const bgDark = t.bgStyle === "gradient" ? isDark(t.primary) || isDark(t.background) : isDark(t.background);
  const dark = t.template === "glass" || t.template === "neon" || t.template === "studio" ? true : bgDark;
  const base = skinFor(t, campaign.type, dark);
  const skin = { ...base, surface: ds.surface === "auto" ? base.surface : SURFACES[ds.surface](dark) };
  const [active, setActive] = useState(0);
  const v = variants[Math.min(active, variants.length - 1)] ?? variants[0];
  const pulse = useCampaignPulse(v.id, !embed && (landing.showLiveCount || landing.showLiveToast), preview);

  const fontHref = useMemo(() => {
    const ids = new Set<FontId>([t.font, ...variants.flatMap((x) => x.config.texts.map((f) => f.font))]);
    return `https://fonts.googleapis.com/css2?${[...ids].map((i) => "family=" + FONTS[i].google).join("&")}&display=swap`;
  }, [t.font, variants]);

  const track = useCallback(
    (type: string, extra?: Record<string, unknown>) => {
      if (preview) return;
      const body = JSON.stringify({ campaignId: v.id, type, visitorId: visitorId(), source: sourceOf(embed), ...extra });
      if (navigator.sendBeacon) navigator.sendBeacon("/api/track", new Blob([body], { type: "application/json" }));
      else fetch("/api/track", { method: "POST", body, headers: { "Content-Type": "application/json" }, keepalive: true });
    },
    [v.id, preview, embed],
  );

  // one "view" per experience per browser session
  const viewed = useRef(new Set<string>());
  useEffect(() => {
    if (preview || viewed.current.has(v.id)) return;
    viewed.current.add(v.id);
    const key = "goda_v_" + v.id;
    try {
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, "1");
    } catch {}
    track("view");
  }, [v.id, preview, track]);

  useEffect(() => {
    if (!embed) return;
    window.parent?.postMessage({ type: "goda:embed-ready", slug: campaign.slug }, "*");
  }, [embed, campaign.slug]);

  const onBand = t.template === "bold";
  const tagColor = t.template === "festive" ? t.secondary : onBand || t.template === "glass" ? "#fff" : t.primary;
  const center = ds.align === "center";
  const vars = { "--r": `${t.radius}px`, ...background(t), color: t.text, fontFamily: FONTS[t.font].css } as React.CSSProperties;
  const hStyle: React.CSSProperties = { ...(onBand ? { color: "#fff" } : {}), ...(ds.headlineWeight ? { fontWeight: ds.headlineWeight } : {}) };

  const logo = (cls: string) =>
    ds.showLogo && t.logoUrl ? (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={t.logoUrl} alt="Logo" className={cx("w-auto object-contain", cls)} />
    ) : null;

  const linkList = ds.showLinks && t.links.length > 0 ? t.links : [];
  const links = linkList.length > 0 && (
    <div className={cx("flex flex-wrap gap-2", center && "justify-center")}>
      {linkList.map((l, i) => (
        <a key={i} href={l.url} target="_blank" rel="noopener noreferrer" className={cx("inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[13px] font-medium transition hover:opacity-80", skin.surface)}>
          {l.label} <ExternalLink className="size-3 opacity-60" />
        </a>
      ))}
    </div>
  );

  const powered = poweredBy && (
    <a href="/" target="_blank" className="inline-flex items-center gap-1 text-[11px] font-medium opacity-60 hover:opacity-100">
      Powered by <b>GODA.Frame</b>
    </a>
  );

  const eyebrow = skin.eyebrow && (
    <div className={cx("flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[.25em]", center && "justify-center")} style={{ color: t.template === "festive" ? t.secondary : t.primary }}>
      <span className="h-px w-6" style={{ background: "currentColor" }} />{skin.eyebrow}
    </div>
  );

  const accent = t.template === "festive" ? t.secondary : t.primary;

  const info = (
    <div className={cx("space-y-3.5", center && "text-center [&_img]:mx-auto")}>
      {logo("h-11 max-w-[200px]")}
      {eyebrow}
      {landing.showLiveCount && (
        <LiveCountBadge
          totalDownloads={pulse.totalDownloads}
          totalViews={pulse.totalViews}
          surface={skin.surface}
          accent={accent}
          center={center}
        />
      )}
      <h1 className={cx("leading-[1.08]", skin.headline)} style={{ ...hStyle, fontSize: `${36 * ds.headlineScale}px` }}>{t.headline}</h1>
      {ds.showSub && t.subheadline && <p className="text-[15px] leading-relaxed opacity-75" style={onBand ? { color: "#fff" } : undefined}>{t.subheadline}</p>}
      {ds.showHashtag && t.hashtag && <div className="text-sm font-bold" style={{ color: tagColor }}>{t.hashtag}</div>}
      <EventInfoCard landing={landing} surface={skin.surface} accent={accent} center={center} onBand={onBand} />
    </div>
  );

  const mobileHeader = (
    <div className={cx("flex items-center gap-2.5", center && "justify-center text-center")}>
      {logo("h-8 max-w-[96px] shrink-0")}
      <div className="min-w-0">
        <h1 className={cx("line-clamp-2 leading-tight", skin.headline)} style={{ ...hStyle, fontSize: `${18 * ds.headlineScale}px` }}>{t.headline}</h1>
        {ds.showHashtag && t.hashtag && <div className="truncate text-[11px] font-bold" style={{ color: tagColor }}>{t.hashtag}</div>}
      </div>
    </div>
  );

  // shown directly on mobile (not hidden behind the info button)
  const mobileInfo = (ds.showSub && t.subheadline) || linkList.length > 0 ? (
    <div className={cx("space-y-2 pb-1", center && "text-center")}>
      {ds.showSub && t.subheadline && <p className="line-clamp-2 text-[13px] leading-snug opacity-75" style={onBand ? { color: "#fff" } : undefined}>{t.subheadline}</p>}
      {linkList.length > 0 && (
        <div className={cx("flex gap-1.5 overflow-x-auto scrollbar-none", center && "justify-center")}>
          {linkList.map((l, i) => (
            <a key={i} href={l.url} target="_blank" rel="noopener noreferrer" className={cx("inline-flex shrink-0 items-center gap-1 rounded-full px-3 py-1 text-[12px] font-medium", skin.surface)}>
              {l.label} <ExternalLink className="size-3 opacity-60" />
            </a>
          ))}
        </div>
      )}
    </div>
  ) : null;

  const mobileFooter = (ds.showFooter && t.footerText) || poweredBy ? (
    <div className="flex items-center justify-center gap-2 text-center text-[10.5px] leading-tight opacity-60">
      {ds.showFooter && t.footerText && <span className="line-clamp-1">{t.footerText}</span>}
      {ds.showFooter && t.footerText && poweredBy && <span>·</span>}
      {powered}
    </div>
  ) : null;

  const footer = (
    <div className={cx("space-y-3 text-xs", center && "text-center")}>
      <QuickShareBar
        slug={v.slug}
        caption={t.caption}
        hashtag={t.hashtag}
        showQuickShare={landing.showQuickShare}
        showPublicReport={landing.showPublicReport}
        publicStats={campaign.config.publicStats}
        surface={skin.surface}
        center={center}
        preview={preview}
        onShare={(ch) => track("share", { channel: ch })}
      />
      {links}
      {ds.showFooter && t.footerText && <p className="whitespace-pre-line opacity-60">{t.footerText}</p>}
      {powered}
    </div>
  );

  const sheet = (
    <div className="space-y-4">
      {logo("h-10 max-w-[160px]")}
      {landing.showLiveCount && (
        <LiveCountBadge
          totalDownloads={pulse.totalDownloads}
          totalViews={pulse.totalViews}
          surface="bg-stone-100 text-stone-800"
          accent={t.primary}
        />
      )}
      <h2 className="text-xl font-bold" style={{ fontFamily: FONTS[t.font].css }}>{t.headline}</h2>
      {t.subheadline && <p className="text-sm text-stone-600">{t.subheadline}</p>}
      {t.hashtag && <p className="text-sm font-bold" style={{ color: t.primary }}>{t.hashtag}</p>}
      <EventInfoCard landing={landing} surface="bg-stone-100 text-stone-800" accent={t.primary} />
      <QuickShareBar
        slug={v.slug}
        caption={t.caption}
        hashtag={t.hashtag}
        showQuickShare={landing.showQuickShare}
        showPublicReport={landing.showPublicReport}
        publicStats={campaign.config.publicStats}
        surface="bg-stone-100 text-stone-800"
        preview={preview}
        onShare={(ch) => track("share", { channel: ch })}
      />
      {t.links.length > 0 && (
        <div className="space-y-2">
          {t.links.map((l, i) => (
            <a key={i} href={l.url} target="_blank" rel="noopener noreferrer" className="flex items-center justify-between rounded-xl bg-stone-100 px-4 py-3 text-sm font-medium">
              {l.label} <ExternalLink className="size-4 opacity-50" />
            </a>
          ))}
        </div>
      )}
      {t.footerText && <p className="whitespace-pre-line text-xs text-stone-500">{t.footerText}</p>}
      {poweredBy && <p className="text-xs text-stone-400">Powered by <b>GODA.Frame</b></p>}
    </div>
  );

  const tabs =
    variants.length > 1 ? (
      <div className={cx("flex gap-1 rounded-full p-1", skin.surface)} role="tablist">
        {variants.map((x, i) => (
          <button
            key={x.id}
            role="tab"
            aria-selected={i === active}
            onClick={() => setActive(i)}
            className="flex-1 truncate rounded-full px-3 py-2 text-[13px] font-semibold transition"
            style={i === active ? { background: accent, color: isDark(accent) ? "#fff" : "#17120E" } : { opacity: 0.75 }}
          >
            {x.label}
          </button>
        ))}
      </div>
    ) : undefined;

  const css = canCustomCss && ds.customCss ? ds.customCss : "";

  return (
    <div style={vars} className={cx("goda-page relative h-dvh w-full overflow-hidden", skin.pageClass, `tpl-${t.template}`)}>
      {/* eslint-disable-next-line @next/next/no-page-custom-font */}
      <link rel="stylesheet" href={fontHref} />
      {css && <style dangerouslySetInnerHTML={{ __html: css.replace(/</g, "") }} />}
      {skin.decor}
      <FrameStudio
        key={v.id}
        campaign={{ ...campaign, id: v.id, slug: v.slug, title: v.title, type: v.type, config: v.config }}
        allowed={v.allowed}
        preview={preview}
        track={track}
        accent={accent}
        embed={embed}
        chrome={{ info, mobileHeader, mobileInfo, mobileFooter, footer, sheet, tabs, dark, surface: skin.surface, button: ds.button === "auto" ? "solid" : ds.button }}
      />
      {!embed && landing.showLiveToast && (
        <LiveActivityToast recent={pulse.recent} type={v.type} accent={accent} />
      )}
    </div>
  );
}
