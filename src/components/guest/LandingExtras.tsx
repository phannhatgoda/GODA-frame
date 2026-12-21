"use client";
import { useEffect, useMemo, useState } from "react";
import {
  ArrowUpRight,
  BarChart3,
  CalendarDays,
  Check,
  Clock,
  Copy,
  Flame,
  MapPin,
  Share2,
  Sparkles,
  X,
} from "lucide-react";
import type { CampaignPulse, PulseItem } from "@/app/api/campaigns/[id]/pulse/route";
import type { LandingConfig } from "@/lib/types";
import { isDark } from "@/lib/color";
import { cx } from "../ui";

function formatAgo(ts: number): string {
  const diff = Math.max(5, Math.floor((Date.now() - ts) / 1000));
  if (diff < 60) return "vừa xong";
  if (diff < 3600) return `${Math.floor(diff / 60)} phút trước`;
  if (diff < 86400) return `${Math.floor(diff / 3600)} giờ trước`;
  return `${Math.floor(diff / 86400)} ngày trước`;
}

function fmtNum(n: number) {
  return new Intl.NumberFormat("vi-VN").format(n);
}

/** Fetches cached public campaign pulse (counts + recent anonymized creations). */
export function useCampaignPulse(campaignId: string, enabled: boolean, preview?: boolean): CampaignPulse {
  const [pulse, setPulse] = useState<CampaignPulse>(() =>
    preview
      ? {
          totalDownloads: 128,
          totalViews: 540,
          recent: [
            { name: "Nguyễn Minh Anh", at: Date.now() - 45_000, source: "zalo" },
            { name: "Trần Hoàng Nam", at: Date.now() - 180_000, source: "facebook" },
          ],
        }
      : { totalDownloads: 0, totalViews: 0, recent: [] },
  );

  useEffect(() => {
    if (!enabled || preview) return;
    let alive = true;
    const load = async () => {
      if (document.visibilityState === "hidden") return;
      try {
        const r = await fetch(`/api/campaigns/${encodeURIComponent(campaignId)}/pulse`);
        if (!r.ok || !alive) return;
        const d = (await r.json()) as CampaignPulse;
        if (alive) setPulse(d);
      } catch {}
    };
    load();
    const timer = setInterval(load, 45_000);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [campaignId, enabled, preview]);

  return pulse;
}

/** Animated live participation counter badge. */
export function LiveCountBadge({
  totalDownloads,
  totalViews,
  surface,
  accent,
  center,
}: {
  totalDownloads: number;
  totalViews: number;
  surface: string;
  accent: string;
  center?: boolean;
}) {
  if (totalDownloads <= 0 && totalViews < 3) return null;
  return (
    <div className={cx("flex flex-wrap items-center gap-2", center && "justify-center")}>
      <span className={cx("inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold", surface)}>
        <span className="relative flex size-2">
          <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-400 opacity-75" />
          <span className="relative inline-flex size-2 rounded-full bg-emerald-500" />
        </span>
        {totalDownloads > 0 ? (
          <span>
            <b style={{ color: accent }}>{fmtNum(totalDownloads)}</b> người đã tạo ảnh
          </span>
        ) : (
          <span>
            <b style={{ color: accent }}>{fmtNum(totalViews)}</b> lượt quan tâm
          </span>
        )}
      </span>
    </div>
  );
}

/** Event info + live countdown + optional primary action CTA card. */
export function EventInfoCard({
  landing,
  surface,
  accent,
  center,
  onBand,
}: {
  landing: LandingConfig;
  surface: string;
  accent: string;
  center?: boolean;
  onBand?: boolean;
}) {
  const [now, setNow] = useState(() => Date.now());
  const targetMs = useMemo(() => {
    if (!landing.eventDate) return null;
    const ms = Date.parse(landing.eventDate);
    return Number.isFinite(ms) ? ms : null;
  }, [landing.eventDate]);

  useEffect(() => {
    if (!landing.showCountdown || !targetMs) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [landing.showCountdown, targetMs]);

  const hasInfo =
    Boolean(landing.eventDateLabel || landing.eventDate || landing.eventLocation || landing.eventNote || (landing.ctaBannerLabel && landing.ctaBannerUrl)) ||
    Boolean(landing.showCountdown && targetMs);
  if (!hasInfo) return null;

  const formattedDate =
    landing.eventDateLabel ||
    (targetMs
      ? new Intl.DateTimeFormat("vi-VN", {
          hour: "2-digit",
          minute: "2-digit",
          day: "2-digit",
          month: "2-digit",
          year: "numeric",
        }).format(new Date(targetMs))
      : "");

  const diffSec = targetMs ? Math.max(0, Math.floor((targetMs - now) / 1000)) : 0;
  const days = Math.floor(diffSec / 86400);
  const hours = Math.floor((diffSec % 86400) / 3600);
  const mins = Math.floor((diffSec % 3600) / 60);
  const secs = diffSec % 60;
  const started = targetMs !== null && targetMs <= now;

  return (
    <div
      className={cx("space-y-3 rounded-[calc(var(--r)*0.85)] p-3.5 text-xs sm:p-4", surface, center && "text-center")}
      style={onBand ? { color: "#fff" } : undefined}
    >
      {/* Live Countdown */}
      {landing.showCountdown && targetMs && (
        <div>
          {started ? (
            <div className={cx("inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold", center && "mx-auto")} style={{ background: accent, color: isDark(accent) ? "#fff" : "#17120E" }}>
              <Flame className="size-3.5" /> Sự kiện đang diễn ra!
            </div>
          ) : (
            <div className="space-y-1.5">
              <div className={cx("flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-wider opacity-70", center && "justify-center")}>
                <Clock className="size-3" /> Đếm ngược tới sự kiện
              </div>
              <div className={cx("grid grid-cols-4 gap-1.5", center && "mx-auto max-w-[260px]")}>
                {[
                  { v: days, l: "Ngày" },
                  { v: hours, l: "Giờ" },
                  { v: mins, l: "Phút" },
                  { v: secs, l: "Giây" },
                ].map((u) => (
                  <div key={u.l} className="rounded-xl bg-black/10 px-2 py-1.5 text-center backdrop-blur-sm">
                    <div className="font-mono text-base font-bold leading-none">{String(u.v).padStart(2, "0")}</div>
                    <div className="mt-1 text-[10px] opacity-70">{u.l}</div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Event Date & Location */}
      {(formattedDate || landing.eventLocation) && (
        <div className={cx("space-y-1.5", landing.showCountdown && targetMs && "border-t border-current/10 pt-2.5")}>
          {formattedDate && (
            <div className={cx("flex items-center gap-2 font-medium", center && "justify-center")}>
              <CalendarDays className="size-3.5 shrink-0" style={{ color: accent }} />
              <span>{formattedDate}</span>
            </div>
          )}
          {landing.eventLocation && (
            <div className={cx("flex items-start gap-2", center && "justify-center")}>
              <MapPin className="mt-0.5 size-3.5 shrink-0" style={{ color: accent }} />
              {landing.eventMapUrl ? (
                <a
                  href={landing.eventMapUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline decoration-current/35 underline-offset-2 hover:opacity-80"
                >
                  {landing.eventLocation}
                </a>
              ) : (
                <span>{landing.eventLocation}</span>
              )}
            </div>
          )}
        </div>
      )}

      {/* Event Highlights / Agenda / Dresscode */}
      {landing.eventNote && (
        <p className="whitespace-pre-line border-t border-current/10 pt-2.5 text-[12.5px] leading-relaxed opacity-85">
          {landing.eventNote}
        </p>
      )}

      {/* Primary Action CTA Button */}
      {landing.ctaBannerLabel && landing.ctaBannerUrl && (
        <div className="pt-1">
          <a
            href={landing.ctaBannerUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-xl px-4 text-xs font-semibold shadow-sm transition hover:opacity-90 active:scale-[.985]"
            style={{ background: accent, color: isDark(accent) ? "#fff" : "#17120E" }}
          >
            {landing.ctaBannerLabel} <ArrowUpRight className="size-3.5" />
          </a>
        </div>
      )}
    </div>
  );
}

/** Quick Viral Share Bar + optional Public Report link right on the landing page. */
export function QuickShareBar({
  slug,
  caption,
  hashtag,
  showQuickShare,
  showPublicReport,
  publicStats,
  surface,
  center,
  preview,
  onShare,
}: {
  slug: string;
  caption?: string;
  hashtag?: string;
  showQuickShare: boolean;
  showPublicReport: boolean;
  publicStats?: boolean;
  surface: string;
  center?: boolean;
  preview?: boolean;
  onShare?: (channel: string) => void;
}) {
  const [copied, setCopied] = useState<"link" | "caption" | null>(null);
  const canReport = Boolean(showPublicReport && publicStats);
  if (!showQuickShare && !canReport) return null;

  const fullCaption = [caption?.trim(), hashtag?.trim()].filter(Boolean).join("\n\n");

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(location.href);
      setCopied("link");
      onShare?.("copy");
      setTimeout(() => setCopied(null), 1800);
    } catch {}
  };

  const copyCaption = async () => {
    if (!fullCaption) return;
    try {
      await navigator.clipboard.writeText(fullCaption);
      setCopied("caption");
      setTimeout(() => setCopied(null), 1800);
    } catch {}
  };

  const shareFb = () => {
    if (preview) return;
    onShare?.("facebook");
    window.open(
      `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(location.href)}`,
      "_blank",
      "noopener,noreferrer,width=600,height=520",
    );
  };

  return (
    <div className={cx("flex flex-wrap items-center gap-1.5", center && "justify-center")}>
      {showQuickShare && (
        <>
          <button
            type="button"
            onClick={copyLink}
            className={cx("inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1.5 text-[12px] font-medium transition hover:opacity-85", surface)}
          >
            {copied === "link" ? <Check className="size-3.5 text-emerald-500" /> : <Copy className="size-3.5 opacity-70" />}
            {copied === "link" ? "Đã chép link" : "Chia sẻ link"}
          </button>
          {fullCaption && (
            <button
              type="button"
              onClick={copyCaption}
              className={cx("inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1.5 text-[12px] font-medium transition hover:opacity-85", surface)}
            >
              {copied === "caption" ? <Check className="size-3.5 text-emerald-500" /> : <Sparkles className="size-3.5 opacity-70" />}
              {copied === "caption" ? "Đã chép caption" : "Chép caption"}
            </button>
          )}
          <button
            type="button"
            onClick={shareFb}
            className={cx("inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1.5 text-[12px] font-medium transition hover:opacity-85", surface)}
          >
            <Share2 className="size-3.5 opacity-70" /> Facebook
          </button>
        </>
      )}
      {canReport && (
        <a
          href={preview ? undefined : `/r/${slug}`}
          target="_blank"
          rel="noopener noreferrer"
          className={cx("inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[12px] font-semibold transition hover:opacity-85", surface)}
        >
          <BarChart3 className="size-3.5 opacity-80" /> Báo cáo lan toả
        </a>
      )}
    </div>
  );
}

/** Floating realtime notification ticker showing recent participants (privacy-safe & dismissible). */
export function LiveActivityToast({
  recent,
  type,
  accent,
}: {
  recent: PulseItem[];
  type: "avatar" | "invitation";
  accent: string;
}) {
  const [dismissed, setDismissed] = useState(false);
  const [idx, setIdx] = useState(0);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (dismissed || recent.length === 0) return;
    const startTimer = setTimeout(() => setVisible(true), 1800);
    const cycle = setInterval(() => {
      setVisible(false);
      setTimeout(() => {
        setIdx((i) => (i + 1) % recent.length);
        setVisible(true);
      }, 450);
    }, 6500);
    return () => {
      clearTimeout(startTimer);
      clearInterval(cycle);
    };
  }, [dismissed, recent.length]);

  if (dismissed || recent.length === 0) return null;
  const item = recent[idx % recent.length];
  if (!item) return null;

  return (
    <div
      className={cx(
        "pointer-events-auto fixed bottom-4 left-4 z-40 hidden max-w-[300px] items-center gap-2.5 rounded-2xl border border-black/10 bg-white/95 px-3 py-2 text-ink shadow-lift backdrop-blur-xl transition-all duration-300 sm:flex",
        visible ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-3 opacity-0",
      )}
    >
      <span
        className="grid size-8 shrink-0 place-items-center rounded-full text-xs font-bold text-white"
        style={{ background: accent }}
      >
        {item.name.charAt(0).toUpperCase()}
      </span>
      <div className="min-w-0 flex-1 text-[11.5px] leading-snug">
        <div className="truncate font-semibold text-ink">{item.name}</div>
        <div className="truncate text-ink-3">
          vừa tạo {type === "invitation" ? "thiệp mời" : "frame ảnh"} · {formatAgo(item.at)}
        </div>
      </div>
      <button
        type="button"
        onClick={() => setDismissed(true)}
        className="rounded-lg p-1 text-ink-3 hover:bg-black/5 hover:text-ink"
        aria-label="Đóng thông báo"
      >
        <X className="size-3.5" />
      </button>
    </div>
  );
}
