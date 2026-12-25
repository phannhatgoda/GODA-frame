"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Check,
  Download,
  ExternalLink,
  Flame,
  ImagePlus,
  Link2,
  Loader2,
  MousePointerClick,
  ScanFace,
  Sparkles,
  Wand2,
  ZoomIn,
} from "lucide-react";
import { cx } from "@/components/ui";
import { detectFace, removeBackground } from "@/lib/client/ai";
import { coverScale, emptyPhoto, loadImage, render, type PhotoState } from "@/lib/client/render";
import { defaultConfig, TEXT_FX_DEFAULT, type FrameConfig, type TextEffect, type TextField } from "@/lib/types";

export interface HeroCampaignData {
  id: string;
  slug: string;
  title: string;
  config: FrameConfig;
  isHot?: boolean;
}

const DEFAULT_HERO_CONFIG: FrameConfig = {
  ...defaultConfig("avatar"),
  width: 1080,
  height: 1080,
  frameUrl: "/samples/avatar-ring.svg",
  bgFill: "#F2F1EE",
  photo: { enabled: true, x: 110, y: 110, w: 860, h: 860, shape: "circle", layer: "below" },
  texts: [],
};

const BG_CHOICES = [
  { id: "none", label: "Gốc", mode: "none" as const, color: "#ffffff" },
  { id: "white", label: "Trắng sạch", mode: "color" as const, color: "#FFFFFF" },
  { id: "warm", label: "Kem ấm", mode: "color" as const, color: "#FEF3C7" },
  { id: "studio", label: "Studio tối", mode: "color" as const, color: "#18181B" },
  { id: "blur", label: "Mờ phông", mode: "blur" as const, color: "#ffffff" },
] as const;

const TEXT_EFFECTS: { id: string; label: string; color: string; effect: TextEffect; effectColor: string; gradientTo: string; intensity: number }[] = [
  { id: "shadow", label: "Đổ bóng", color: "#FFFFFF", effect: "shadow", effectColor: "#000000", gradientTo: "#FF5A1F", intensity: 70 },
  { id: "gold", label: "Vàng kim", color: "#FDE68A", effect: "gradient", effectColor: "#B45309", gradientTo: "#D97706", intensity: 80 },
  { id: "outline", label: "Viền đậm", color: "#FFFFFF", effect: "outline", effectColor: "#171717", gradientTo: "#FF5A1F", intensity: 65 },
  { id: "3d", label: "Nổi 3D", color: "#FFFFFF", effect: "3d", effectColor: "#C8102E", gradientTo: "#FF5A1F", intensity: 75 },
];

function loadHeroFrame(url: string): Promise<HTMLImageElement> {
  const src = (url || "").trim() || "/samples/avatar-ring.svg";
  // Load directly first (same as FrameStudio) — works for both /api/files/... and public R2 CDN URLs without auth!
  return loadImage(src).catch(
    () =>
      // Fallback without crossOrigin so the frame ALWAYS displays visibly even if a custom CDN omits CORS headers
      new Promise<HTMLImageElement>((resolve, reject) => {
        const img = new Image();
        img.decoding = "async";
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error("Không tải được ảnh khung"));
        img.src = src;
      }),
  );
}

export function HeroInteractiveCard({
  campaign,
  hostDomain = "khunghinh.app",
  editable = false,
}: {
  campaign?: HeroCampaignData | null;
  hostDomain?: string;
  editable?: boolean;
}) {
  const baseCfg = campaign?.config?.frameUrl ? campaign.config : DEFAULT_HERO_CONFIG;
  const slug = campaign?.slug || "";
  const cleanDomain = hostDomain.replace(/^www\./i, "");
  const supportsSubdomain = cleanDomain === "khunghinh.app" || !cleanDomain.startsWith("frame.");
  const displayUrl = slug
    ? supportsSubdomain
      ? `${slug}.${cleanDomain}`
      : `${cleanDomain}/f/${slug}`
    : "year-end-2026.khunghinh.app";
  const linkHref = slug
    ? supportsSubdomain
      ? `https://${slug}.${cleanDomain}?src=home-hero`
      : `/f/${slug}?src=home-hero`
    : "/dashboard/new";

  const rootRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const [inView, setInView] = useState(false);
  const [interacted, setInteracted] = useState(false);
  const [copied, setCopied] = useState(false);

  const [frameImg, setFrameImg] = useState<HTMLImageElement | null>(null);
  const [photo, setPhoto] = useState<PhotoState>(emptyPhoto);
  const [rawImg, setRawImg] = useState<HTMLImageElement | null>(null);
  const [cutoutImg, setCutoutImg] = useState<HTMLCanvasElement | null>(null);

  const [busyAi, setBusyAi] = useState<"face" | "bg" | null>(null);
  const [statusMsg, setStatusMsg] = useState("Tự động căn khuôn mặt 1:1");
  const [faceDone, setFaceDone] = useState(false);
  const [bgIdx, setBgIdx] = useState(0);

  // Text effect interactive drawer
  const [textOpen, setTextOpen] = useState(false);
  const [customText, setCustomText] = useState("");
  const [effectIdx, setEffectIdx] = useState(0);

  // Drag pan state
  const dragRef = useRef<{ x: number; y: number; dx: number; dy: number } | null>(null);

  // Scroll-into-view trigger for entrance & attention animations
  useEffect(() => {
    const el = rootRef.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setInView(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setInView(true);
          io.disconnect();
        }
      },
      { threshold: 0.2 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // Load real frame image directly (with automatic fallback)
  useEffect(() => {
    let alive = true;
    loadHeroFrame(baseCfg.frameUrl)
      .then((img) => {
        if (alive) setFrameImg(img);
      })
      .catch(() => {
        if (alive) setFrameImg(null);
      });
    return () => {
      alive = false;
    };
  }, [baseCfg.frameUrl]);

  // Build effective FrameConfig (injects live text field if user edits text)
  const effectiveConfig = useCallback((): { cfg: FrameConfig; values: Record<string, string> } => {
    const fx = TEXT_EFFECTS[effectIdx];
    const hasExistingText = baseCfg.texts && baseCfg.texts.length > 0;
    if (hasExistingText) {
      const first = baseCfg.texts[0];
      const updatedFirst: TextField = {
        ...first,
        color: customText.trim() ? fx.color : first.color,
        effect: customText.trim() ? fx.effect : first.effect,
        effectColor: customText.trim() ? fx.effectColor : first.effectColor,
        gradientTo: customText.trim() ? fx.gradientTo : first.gradientTo,
        intensity: customText.trim() ? fx.intensity : first.intensity,
      };
      return {
        cfg: { ...baseCfg, texts: [updatedFirst, ...baseCfg.texts.slice(1)] },
        values: customText.trim() ? { [first.id]: customText.trim() } : {},
      };
    }
    if (!customText.trim()) return { cfg: baseCfg, values: {} };
    const overlayField: TextField = {
      ...TEXT_FX_DEFAULT,
      id: "__hero_text",
      label: "Chữ hiển thị",
      placeholder: "",
      defaultValue: "",
      x: Math.round(baseCfg.width / 2),
      y: Math.round(baseCfg.height * 0.87),
      maxWidth: Math.round(baseCfg.width * 0.78),
      fontSize: Math.round(baseCfg.width * 0.062),
      weight: 800,
      font: "be-vietnam",
      color: fx.color,
      align: "center",
      uppercase: false,
      required: false,
      effect: fx.effect,
      effectColor: fx.effectColor,
      gradientTo: fx.gradientTo,
      intensity: fx.intensity,
    };
    return {
      cfg: { ...baseCfg, texts: [overlayField] },
      values: { __hero_text: customText.trim() },
    };
  }, [baseCfg, customText, effectIdx]);

  // Render live canvas whenever frame, photo, or text changes
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const { cfg, values } = effectiveConfig();
    if (canvas.width !== cfg.width || canvas.height !== cfg.height) {
      canvas.width = cfg.width;
      canvas.height = cfg.height;
    }
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Build a clean studio portrait silhouette as the placeholder photo so render()
    // obeys cfg.photo.layer (below/above), cfg.photo.shape, frameImg, and cfg.texts identically to /f/[slug]!
    let effectivePhoto = photo;
    if (!photo.img && cfg.photo.enabled) {
      const ph = document.createElement("canvas");
      ph.width = 512;
      ph.height = 512;
      const pctx = ph.getContext("2d")!;
      const grad = pctx.createLinearGradient(0, 0, 0, 512);
      grad.addColorStop(0, "#E7E5E4");
      grad.addColorStop(1, "#D6D3D1");
      pctx.fillStyle = grad;
      pctx.fillRect(0, 0, 512, 512);
      pctx.fillStyle = "#A8A29E";
      pctx.beginPath();
      pctx.arc(256, 184, 88, 0, Math.PI * 2);
      pctx.fill();
      pctx.beginPath();
      pctx.ellipse(256, 452, 162, 174, 0, Math.PI, Math.PI * 2);
      pctx.fill();
      effectivePhoto = { ...emptyPhoto(), img: ph, natW: 512, natH: 512 };
    }

    render(ctx, cfg, { frame: frameImg, photo: effectivePhoto, values, guides: false });
  }, [effectiveConfig, frameImg, photo]);

  const runFaceAlign = useCallback(
    async (img: HTMLImageElement, showFeedback = true) => {
      setBusyAi("face");
      if (showFeedback) setStatusMsg("AI đang nhận diện khuôn mặt...");
      try {
        const box = await detectFace(img);
        if (!box) {
          if (showFeedback) setStatusMsg("Không thấy khuôn mặt rõ — bạn kéo tay để căn nhé");
          return;
        }
        const natW = img.naturalWidth || img.width;
        const natH = img.naturalHeight || img.height;
        const baseS = coverScale(baseCfg, natW, natH);
        const targetFaceH = baseCfg.photo.h * 0.38;
        const desiredScale = Math.min(2.6, Math.max(1, targetFaceH / (box.h * baseS)));
        const s = baseS * desiredScale;
        const faceCx = box.x + box.w / 2;
        const faceCy = box.y + box.h * 0.45;
        const dx = (natW / 2 - faceCx) * s;
        const dy = (natH / 2 - faceCy) * s - baseCfg.photo.h * 0.06;
        setPhoto((p) => ({ ...p, scale: desiredScale, dx, dy }));
        setFaceDone(true);
        setStatusMsg("AI đã căn giữa khuôn mặt 1:1 ✓");
      } catch {
        if (showFeedback) setStatusMsg("Không chạy được AI căn mặt trên trình duyệt này");
      } finally {
        setBusyAi(null);
      }
    },
    [baseCfg],
  );

  async function onPickFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setInteracted(true);
    setCutoutImg(null);
    setBgIdx(0);
    setFaceDone(false);
    const objUrl = URL.createObjectURL(file);
    try {
      const img = await loadImage(objUrl);
      const natW = img.naturalWidth || img.width;
      const natH = img.naturalHeight || img.height;
      setRawImg(img);
      setPhoto({
        ...emptyPhoto(),
        img,
        natW,
        natH,
      });
      await runFaceAlign(img, true);
    } catch {
      setStatusMsg("Không đọc được ảnh — thử chọn ảnh JPG/PNG khác");
    }
  }

  async function handleFaceClick() {
    if (editable) return;
    setInteracted(true);
    if (!rawImg) {
      fileRef.current?.click();
      return;
    }
    await runFaceAlign(rawImg, true);
  }

  async function handleBgClick() {
    if (editable) return;
    setInteracted(true);
    if (!rawImg) {
      fileRef.current?.click();
      return;
    }
    const nextIdx = (bgIdx + 1) % BG_CHOICES.length;
    const choice = BG_CHOICES[nextIdx];
    if (choice.mode === "none") {
      setBgIdx(0);
      setPhoto((p) => ({ ...p, img: rawImg, bg: { mode: "none", color: "#ffffff", source: null } }));
      setStatusMsg("Đã khôi phục nền gốc");
      return;
    }

    let cut = cutoutImg;
    if (!cut) {
      setBusyAi("bg");
      setStatusMsg("AI đang tách nền trên trình duyệt...");
      try {
        cut = await removeBackground(rawImg);
        setCutoutImg(cut);
      } catch {
        setStatusMsg("Không tách được nền — thử ảnh chân dung rõ hơn");
        setBusyAi(null);
        return;
      } finally {
        setBusyAi(null);
      }
    }
    setBgIdx(nextIdx);
    setPhoto((p) => ({
      ...p,
      img: cut,
      bg: { mode: choice.mode, color: choice.color, source: rawImg },
    }));
    setStatusMsg(`Đã tách nền · ${choice.label}`);
  }

  function handleTextClick() {
    if (editable) return;
    setInteracted(true);
    setTextOpen((v) => !v);
    if (!textOpen && !customText) {
      setCustomText(baseCfg.texts?.[0]?.defaultValue || "Nguyễn Minh Anh");
    }
  }

  function handleDownload() {
    if (editable) return;
    setInteracted(true);
    if (!photo.img && !customText.trim()) {
      fileRef.current?.click();
      return;
    }
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${slug || "goda-frame"}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
      setStatusMsg("Đã tải ảnh PNG sắc nét ✓");
      if (campaign?.id) {
        fetch("/api/track", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ campaignId: campaign.id, type: "download", source: "home-hero" }),
        }).catch(() => {});
      }
    }, "image/png");
  }

  function copyLink() {
    if (editable) return;
    const full = slug
      ? supportsSubdomain
        ? `https://${slug}.${cleanDomain}`
        : `${window.location.origin}/f/${slug}`
      : window.location.href;
    navigator.clipboard?.writeText(full).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  // Pointer drag-to-pan on uploaded photo
  function onPointerDown(e: React.PointerEvent<HTMLCanvasElement>) {
    if (editable) return;
    setInteracted(true);
    if (!photo.img) {
      fileRef.current?.click();
      return;
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = { x: e.clientX, y: e.clientY, dx: photo.dx, dy: photo.dy };
  }

  function onPointerMove(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!dragRef.current || !canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const ratio = baseCfg.width / Math.max(1, rect.width);
    const nx = dragRef.current.dx + (e.clientX - dragRef.current.x) * ratio;
    const ny = dragRef.current.dy + (e.clientY - dragRef.current.y) * ratio;
    setPhoto((p) => ({ ...p, dx: nx, dy: ny }));
  }

  function onPointerUp() {
    dragRef.current = null;
  }

  const animateCue = inView && !interacted && !editable;

  return (
    <div
      ref={rootRef}
      className={cx(
        "relative mx-auto w-full min-w-0 max-w-[430px]",
        inView ? "hero-card-in" : "opacity-0",
      )}
    >
      <div className="relative overflow-hidden rounded-[24px] border border-line bg-white p-3 shadow-lift sm:rounded-[28px] sm:p-4">
        {/* Top link bar — optional Hot tagline + full-width clickable subdomain link & copy button */}
        <div className="space-y-2 pb-3 sm:pb-3.5">
          {campaign?.isHot && (
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-gradient-to-r from-orange-500 to-rose-600 px-2.5 py-0.5 text-[10.5px] font-bold text-white shadow-xs">
                <Flame className="size-3 fill-amber-200 text-amber-200" />
                Frame đang Hot
              </span>
              {campaign.title && (
                <span className="min-w-0 truncate text-[11px] font-medium text-ink-3">{campaign.title}</span>
              )}
            </div>
          )}
          <div className="flex items-center justify-between gap-2">
            <a
              href={editable ? undefined : linkHref}
              target={slug && !editable ? "_blank" : undefined}
              rel={slug && !editable ? "noopener noreferrer" : undefined}
              className="group flex min-w-0 flex-1 items-center gap-1.5 rounded-full border border-line bg-canvas px-3 py-1 text-[11px] font-medium text-ink-2 transition hover:border-brand/50 hover:text-brand sm:text-[11.5px]"
              title={slug ? `Mở chiến dịch ${campaign?.title || slug}` : "Tạo trang frame của bạn"}
            >
              <span className="size-1.5 shrink-0 rounded-full bg-ok" />
              <span className="min-w-0 truncate">{displayUrl}</span>
              {slug && <ExternalLink className="size-3 shrink-0 opacity-50 transition group-hover:opacity-100" />}
            </a>
            <button
              type="button"
              onClick={copyLink}
              title="Sao chép đường dẫn"
              className="grid size-7 shrink-0 cursor-pointer place-items-center rounded-full border border-line bg-canvas text-ink-3 transition hover:border-brand/40 hover:text-brand"
            >
              {copied ? <Check className="size-3.5 text-ok" /> : <Link2 className="size-3.5" />}
            </button>
          </div>
        </div>

        {/* Interactive real canvas stage */}
        <div className="relative overflow-hidden rounded-[18px] border border-line-subtle bg-surface-2 p-3.5 sm:rounded-[20px] sm:p-5">
          <span aria-hidden className="pointer-events-none absolute left-2.5 top-2.5 size-3 rounded-tl-[2px] border-l-[1.5px] border-t-[1.5px] border-ink/25 sm:left-3 sm:top-3 sm:size-3.5" />
          <span aria-hidden className="pointer-events-none absolute right-2.5 top-2.5 size-3 rounded-tr-[2px] border-r-[1.5px] border-t-[1.5px] border-ink/25 sm:right-3 sm:top-3 sm:size-3.5" />
          <span aria-hidden className="pointer-events-none absolute bottom-2.5 left-2.5 size-3 rounded-bl-[2px] border-b-[1.5px] border-l-[1.5px] border-ink/25 sm:bottom-3 sm:left-3 sm:size-3.5" />
          <span aria-hidden className="pointer-events-none absolute bottom-2.5 right-2.5 size-3 rounded-br-[2px] border-b-[1.5px] border-r-[1.5px] border-ink/25 sm:bottom-3 sm:right-3 sm:size-3.5" />

          <div
            className={cx(
              "relative mx-auto w-full max-w-[290px] overflow-hidden rounded-2xl shadow-[0_8px_24px_rgb(17_17_16/.10)] transition-transform sm:w-[86%] sm:max-w-none",
              animateCue && "hero-breathe",
            )}
            style={{ aspectRatio: `${baseCfg.width} / ${baseCfg.height}` }}
          >
            <canvas
              ref={canvasRef}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerUp}
              className={cx(
                "block size-full touch-none select-none",
                photo.img ? "cursor-grab active:cursor-grabbing" : "cursor-pointer",
              )}
            />

            {/* Attention-grabbing click cue when no photo uploaded yet */}
            {!photo.img && !editable && (
              <button
                type="button"
                onClick={() => {
                  setInteracted(true);
                  fileRef.current?.click();
                }}
                className="group absolute inset-0 flex cursor-pointer items-center justify-center bg-black/0 transition hover:bg-black/10"
              >
                <span className="relative inline-flex items-center gap-1.5 rounded-full bg-ink/85 px-3 py-1.5 text-[11.5px] font-semibold text-white shadow-lg backdrop-blur-sm transition group-hover:scale-105">
                  {animateCue && (
                    <span aria-hidden className="hero-click-ring pointer-events-none absolute inset-0 rounded-full border-2 border-brand" />
                  )}
                  <MousePointerClick className="size-3.5 text-amber-300" />
                  Chạm để ghép ảnh thật
                </span>
              </button>
            )}

            {/* Quick change photo button once uploaded */}
            {photo.img && (
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="absolute right-2 top-2 inline-flex cursor-pointer items-center gap-1 rounded-full bg-ink/75 px-2.5 py-1 text-[10.5px] font-medium text-white backdrop-blur-sm transition hover:bg-ink"
              >
                <ImagePlus className="size-3" /> Đổi ảnh
              </button>
            )}

            {busyAi && (
              <div className="absolute inset-0 flex items-center justify-center bg-black/35 backdrop-blur-[2px]">
                <span className="inline-flex items-center gap-2 rounded-full bg-white px-3.5 py-1.5 text-xs font-semibold text-ink shadow-lg">
                  <Loader2 className="size-3.5 animate-spin text-brand" />
                  {busyAi === "face" ? "AI đang căn mặt..." : "AI đang tách nền..."}
                </span>
              </div>
            )}
          </div>

          {/* Mini zoom slider when photo is loaded */}
          {photo.img && (
            <div className="mx-auto mt-3 flex w-[86%] items-center gap-2">
              <ZoomIn className="size-3.5 shrink-0 text-ink-3" />
              <input
                type="range"
                min={0.7}
                max={2.6}
                step={0.05}
                value={photo.scale}
                onChange={(e) => setPhoto((p) => ({ ...p, scale: Number(e.target.value) }))}
                className="w-full"
                aria-label="Phóng to ảnh"
              />
            </div>
          )}

          <div className="mt-3.5 flex items-center justify-center gap-1.5 text-[11px] font-medium text-ink-3">
            <ScanFace className="size-3.5 shrink-0 text-brand" />
            <span className="truncate">{statusMsg}</span>
          </div>

          <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={onPickFile} />
        </div>

        {/* 3 Real Interactive Feature Pills (with staggered attention bounce on scroll-in) */}
        <div className="mt-3 grid grid-cols-3 gap-1.5 text-center text-[10.5px] font-medium text-ink-2 sm:mt-3.5 sm:gap-2 sm:text-[11.5px]">
          <button
            type="button"
            disabled={busyAi !== null}
            onClick={handleFaceClick}
            style={animateCue ? { animationDelay: "0.2s" } : undefined}
            className={cx(
              "inline-flex min-w-0 cursor-pointer items-center justify-center gap-1 overflow-hidden rounded-xl border px-1.5 py-2 transition hover:border-brand/50 hover:bg-white hover:text-ink active:scale-[0.97] sm:gap-1.5 sm:px-2",
              faceDone ? "border-brand bg-brand-50/60 text-brand" : "border-line bg-canvas",
              animateCue && "hero-chip-bounce",
            )}
          >
            <ScanFace className="size-3.5 shrink-0" />
            <span className="truncate">Căn mặt AI</span>
          </button>

          <button
            type="button"
            disabled={busyAi !== null}
            onClick={handleBgClick}
            style={animateCue ? { animationDelay: "0.75s" } : undefined}
            className={cx(
              "inline-flex min-w-0 cursor-pointer items-center justify-center gap-1 overflow-hidden rounded-xl border px-1.5 py-2 transition hover:border-brand/50 hover:bg-white hover:text-ink active:scale-[0.97] sm:gap-1.5 sm:px-2",
              bgIdx > 0 ? "border-brand bg-brand-50/60 text-brand" : "border-line bg-canvas",
              animateCue && "hero-chip-bounce",
            )}
          >
            <Wand2 className="size-3.5 shrink-0" />
            <span className="truncate">{bgIdx > 0 ? BG_CHOICES[bgIdx].label : "Tách nền"}</span>
          </button>

          <button
            type="button"
            onClick={handleTextClick}
            style={animateCue ? { animationDelay: "1.3s" } : undefined}
            className={cx(
              "inline-flex min-w-0 cursor-pointer items-center justify-center gap-1 overflow-hidden rounded-xl border px-1.5 py-2 transition hover:border-brand/50 hover:bg-white hover:text-ink active:scale-[0.97] sm:gap-1.5 sm:px-2",
              textOpen || customText.trim() ? "border-brand bg-brand-50/60 text-brand" : "border-line bg-canvas",
              animateCue && "hero-chip-bounce",
            )}
          >
            <Sparkles className="size-3.5 shrink-0" />
            <span className="truncate">Hiệu ứng chữ</span>
          </button>
        </div>

        {/* Compact inline Text & Effects bar when toggled */}
        {textOpen && (
          <div className="mt-2.5 space-y-2 rounded-xl border border-line bg-canvas p-2.5 animate-in">
            <input
              value={customText}
              onChange={(e) => setCustomText(e.target.value)}
              maxLength={40}
              placeholder="Nhập tên hoặc thông điệp lên khung..."
              className="h-8 w-full rounded-lg border border-line bg-white px-2.5 text-xs text-ink outline-none focus:border-brand"
            />
            <div className="flex flex-wrap gap-1">
              {TEXT_EFFECTS.map((fx, i) => (
                <button
                  key={fx.id}
                  type="button"
                  onClick={() => setEffectIdx(i)}
                  className={cx(
                    "cursor-pointer rounded-full border px-2 py-0.5 text-[10.5px] font-medium transition",
                    effectIdx === i ? "border-ink bg-ink text-white" : "border-line bg-white text-ink-2 hover:border-ink-3",
                  )}
                >
                  {fx.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Primary Download / Try CTA */}
        <button
          type="button"
          onClick={handleDownload}
          className={cx(
            "mt-3 flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-brand text-sm font-medium text-white shadow-[0_1px_1px_rgb(0_0_0/.08),0_10px_24px_-10px_color-mix(in_oklab,var(--color-brand)_68%,transparent)] transition hover:bg-brand-600 active:scale-[.985]",
            animateCue && "hero-cta-nudge",
          )}
        >
          {photo.img || customText.trim() ? (
            <>
              <Download className="size-4" /> Tải ảnh & chia sẻ
            </>
          ) : (
            <>
              <ImagePlus className="size-4" /> Tải ảnh & chia sẻ
            </>
          )}
        </button>
      </div>
    </div>
  );
}
