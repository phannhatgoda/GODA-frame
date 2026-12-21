"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import {
  ArrowLeft, BarChart3, Check, Copy, Download, Eraser, Eye, ImageUp, Laptop, Link2, Loader2, Lock, Monitor, Palette, Plus, Rocket, RotateCcw, ScanSearch, Smartphone, Sparkles, Trash2, Type, Upload, Users, Wand2, X, Archive,
} from "lucide-react";
import { api, Badge, Button, cx, Field, Input, Segmented, Select, Switch, Textarea, useToast } from "../ui";
import { FramePlacer } from "./FramePlacer";
import { useFitBox } from "../useFitBox";
import { PublicReportToggle } from "../PublicReportToggle";
import { TextEffectsPanel } from "./TextEffects";
import { TemplateThumb } from "../TemplateThumb";
import { AiFrameDesigner, type GeneratedFramePayload } from "./AiFrameDesigner";
import { VoiceMic } from "../VoiceMic";
import { detectTransparentSlot, loadImage } from "@/lib/client/render";
import { detectLayoutFromImage } from "@/lib/client/detectLayout";
import { eraseSlotBackground } from "@/lib/client/cutout";
import { extractPaletteFromImage } from "@/lib/client/palette";
import type { LayoutAnalysisResult } from "@/app/api/ai/analyze-layout/route";
import { COMMUNITY_CATEGORIES, DEFAULT_DESIGN, DEFAULT_LANDING, TEXT_FX_DEFAULT, FONTS, TEMPLATE_PRESETS, TEMPLATES, type BgStyle, type CampaignPublic, type CommunityCategory, type Design, type FontId, type FrameConfig, type LandingConfig, type TemplateId, type TextField, type Theme } from "@/lib/types";
import type { Features } from "@/lib/features";

const SAMPLES = [
  { url: "/samples/avatar-ring.svg", label: "Vòng tròn", w: 1080, h: 1080 },
  { url: "/samples/avatar-badge.svg", label: "Băng rôn", w: 1080, h: 1080 },
  { url: "/samples/invitation-classic.svg", label: "Thiệp cổ điển", w: 1080, h: 1350 },
];

const PALETTES = [
  { p: "#FF5A1F", b: "#FFF7F2", t: "#17120E" },
  { p: "#2346FF", b: "#F3F6FF", t: "#0B1233" },
  { p: "#0F9D74", b: "#F0FBF6", t: "#0A2A20" },
  { p: "#B4532A", b: "#FBF7F0", t: "#2A1A10" },
  { p: "#D61F69", b: "#FFF4F8", t: "#2B0A18" },
  { p: "#F5B700", b: "#111111", t: "#FAFAFA" },
];

type Tab = "frame" | "theme" | "share";

const UPLOAD_LIMIT = 3.9 * 1024 * 1024; // serverless body limit (4.5MB) minus multipart overhead

/** Downscale/re-encode large images in the browser. WebP keeps transparency, so frames stay intact. */
async function compress(file: File): Promise<Blob> {
  if (file.size <= UPLOAD_LIMIT) return file;
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((res, rej) => {
      const i = new Image();
      i.onload = () => res(i);
      i.onerror = () => rej(new Error("Ảnh không hợp lệ"));
      i.src = url;
    });
    let max = 2400;
    for (const q of [0.92, 0.85, 0.75, 0.65]) {
      const s = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement("canvas");
      c.width = Math.round(img.naturalWidth * s);
      c.height = Math.round(img.naturalHeight * s);
      c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
      const blob = await new Promise<Blob | null>((r) => c.toBlob(r, "image/webp", q));
      if (blob && blob.size <= UPLOAD_LIMIT) return blob;
      max = Math.round(max * 0.85);
    }
    throw new Error("Ảnh quá lớn, vui lòng dùng ảnh dưới 4MB");
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function uploadFile(file: File) {
  const fd = new FormData();
  const blob = await compress(file);
  fd.append("file", blob, blob === file ? file.name : file.name.replace(/\.\w+$/, "") + ".webp");
  return api<{ url: string }>("/api/upload", { method: "POST", body: fd });
}

export type OtherCampaign = { id: string; title: string; type: string; status: string };

export function CampaignEditor({ initial, perms, appUrl, others = [], sharedDomains = [] }: { initial: CampaignPublic; perms: Features; appUrl: string; others?: OtherCampaign[]; sharedDomains?: string[] }) {
  const router = useRouter();
  const toast = useToast();
  const [c, setC] = useState(initial);
  const [tab, setTab] = useState<Tab>("frame");
  const [saving, setSaving] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [device, setDevice] = useState<"mobile" | "desktop">("mobile");
  const [stageMode, setStageMode] = useState<"canvas" | "preview">("canvas");
  const [designerOpen, setDesignerOpen] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [selected, setSelected] = useState<string | null>("photo");
  const dirty = useRef(false);
  const iframe = useRef<HTMLIFrameElement>(null);

  // push live state to preview iframe
  // companion campaigns are loaded server-side by the preview page → reload it after they change & are saved
  const compKey = c.theme.companions.map((x) => x.campaignId).join(",");
  const [frameKey, setFrameKey] = useState(compKey);
  useEffect(() => {
    if (compKey === frameKey) return;
    const t = setTimeout(() => setFrameKey(compKey), 1600);
    return () => clearTimeout(t);
  }, [compKey, frameKey]);

  const pushPreview = useCallback(() => {
    iframe.current?.contentWindow?.postMessage({ type: "goda:preview", campaign: { theme: c.theme, config: c.config, title: c.title, type: c.type } }, location.origin);
  }, [c]);
  useEffect(() => {
    pushPreview();
  }, [pushPreview]);
  useEffect(() => {
    const on = (e: MessageEvent) => e.origin === location.origin && e.data?.type === "goda:preview-ready" && pushPreview();
    window.addEventListener("message", on);
    return () => window.removeEventListener("message", on);
  }, [pushPreview]);

  // debounced autosave
  useEffect(() => {
    if (!dirty.current) return;
    setSaving("saving");
    const t = setTimeout(async () => {
      try {
        await api(`/api/campaigns/${c.id}`, { method: "PATCH", json: { title: c.title, theme: c.theme, config: c.config } });
        setSaving("saved");
      } catch (e) {
        setSaving("error");
        toast((e as Error).message, "bad");
      }
    }, 700);
    return () => clearTimeout(t);
  }, [c.theme, c.config, c.title, c.id, toast]);

  const setTheme = (p: Partial<Theme>) => { dirty.current = true; setC((x) => ({ ...x, theme: { ...x.theme, ...p } })); };
  const setConfig = (p: Partial<FrameConfig>) => { dirty.current = true; setC((x) => ({ ...x, config: { ...x.config, ...p } })); };
  const setTitle = (title: string) => { dirty.current = true; setC((x) => ({ ...x, title })); };

  async function setStatus(status: "draft" | "published" | "archived") {
    try {
      await api(`/api/campaigns/${c.id}`, { method: "PATCH", json: { status } });
      setC((x) => ({ ...x, status }));
      toast(status === "published" ? "🚀 Đã xuất bản! Gửi link cho mọi người thôi" : status === "archived" ? "Đã lưu trữ chiến dịch" : "Đã chuyển về bản nháp");
      router.refresh();
    } catch (e) {
      toast((e as Error).message, "bad");
    }
  }

  const publicUrl = `${appUrl}/f/${c.slug}`;

  function addText() {
    if (c.config.texts.length >= 6) return;
    const id = "t" + Date.now().toString(36);
    const t: TextField = {
      id,
      label: c.config.texts.length ? "Chức danh / Đơn vị" : "Họ và tên",
      placeholder: c.config.texts.length ? "VD: Phòng Marketing" : "VD: Nguyễn Văn An",
      defaultValue: "",
      x: Math.round(c.config.width / 2),
      y: Math.round(c.config.height * (0.62 + c.config.texts.length * 0.08)),
      maxWidth: Math.round(c.config.width * 0.8),
      fontSize: Math.round(c.config.width * (c.config.texts.length ? 0.035 : 0.056)),
      font: "be-vietnam",
      color: "#17120E",
      weight: 700,
      align: "center",
      uppercase: false,
      required: c.config.texts.length === 0,
      ...TEXT_FX_DEFAULT,
    };
    setConfig({ texts: [...c.config.texts, t] });
    setSelected(id);
  }

  async function analyzeLayoutWithAi() {
    if (!c.config.frameUrl) {
      toast("Hãy tải ảnh frame hoặc tạo bằng AI trước", "bad");
      return;
    }
    setAnalyzing(true);
    try {
      const img = await loadImage(c.config.frameUrl);
      const maxDim = 840;
      const s = Math.min(1, maxDim / Math.max(img.naturalWidth || 1080, img.naturalHeight || 1080));
      const cv = document.createElement("canvas");
      cv.width = Math.max(1, Math.round((img.naturalWidth || 1080) * s));
      cv.height = Math.max(1, Math.round((img.naturalHeight || 1080) * s));
      const ctx = cv.getContext("2d")!;
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, cv.width, cv.height);
      ctx.drawImage(img, 0, 0, cv.width, cv.height);
      const imageDataUrl = cv.toDataURL("image/jpeg", 0.85);

      // 1. Run instant real pixel-level Computer Vision on the actual design image
      const localHint = detectLayoutFromImage(img, c.config.width, c.config.height, c.type);

      // 2. Ask Vision AI (with pixel coordinates as geometric hint); falls back cleanly to Pixel CV
      const res = await api<{ result: LayoutAnalysisResult }>("/api/ai/analyze-layout", {
        method: "POST",
        json: {
          imageDataUrl,
          width: c.config.width,
          height: c.config.height,
          type: c.type,
          localHint,
        },
      });
      const r = res.result;
      const patch: Partial<FrameConfig> = {};
      if (r.photo) {
        patch.photo = {
          ...c.config.photo,
          enabled: r.photo.enabled,
          x: r.photo.x,
          y: r.photo.y,
          w: r.photo.w,
          h: r.photo.h,
          shape: r.photo.shape,
          layer: r.photo.needsCutout ? "above" : c.config.photo.layer,
        };
      }
      if (r.texts && r.texts.length > 0) {
        patch.texts = r.texts.map((t, i) => ({
          id: "ai_" + Date.now().toString(36) + "_" + i,
          label: t.label,
          placeholder: t.placeholder,
          defaultValue: "",
          x: t.x,
          y: t.y,
          maxWidth: t.maxWidth,
          fontSize: t.fontSize,
          font: t.font || "be-vietnam",
          color: t.color,
          weight: t.weight,
          align: t.align,
          uppercase: false,
          required: i === 0,
          ...TEXT_FX_DEFAULT,
        }));
      }
      setConfig(patch);
      if (patch.photo && !patch.photo.enabled && patch.texts && patch.texts.length > 0) {
        setSelected(patch.texts[0].id);
      }
      toast(r.summary || "AI đã tự động nhận diện vùng ảnh và các trường thông tin!");
    } catch (e) {
      toast((e as Error).message || "Không thể phân tích bố cục ảnh", "bad");
    } finally {
      setAnalyzing(false);
    }
  }

  function handleGeneratedFrame(payload: GeneratedFramePayload) {
    const nextCfg: Partial<FrameConfig> = {
      frameUrl: payload.url,
      width: payload.width,
      height: payload.height,
      photo: payload.photo,
    };
    if (payload.texts.length > 0 && c.config.texts.length === 0) {
      nextCfg.texts = payload.texts;
    }
    setConfig(nextCfg);
    if (payload.palette.primary) {
      setTheme({
        primary: payload.palette.primary,
        secondary: payload.palette.secondary,
        background: payload.palette.background,
        text: payload.palette.text,
      });
    }
    setTab("frame");
    setStageMode("canvas");
  }

  const showCanvasStage = tab === "frame" && stageMode === "canvas";

  return (
    <div className="-mx-4 -mt-5 flex flex-col sm:-mx-6 lg:-mx-7 lg:-mb-8 lg:-mt-6 lg:h-dvh lg:overflow-hidden">
      {/* Top Studio Bar */}
      <div className="sticky top-14 z-20 flex shrink-0 flex-wrap items-center gap-2.5 border-b border-line bg-white/90 px-4 py-2.5 backdrop-blur-xl sm:px-5 lg:static lg:flex-nowrap">
        <Link href="/dashboard" className="rounded-lg p-1.5 text-ink-2 transition hover:bg-surface-2 hover:text-ink" title="Quay lại">
          <ArrowLeft className="size-5" />
        </Link>

        <div className="min-w-0 flex-1 lg:max-w-[240px] xl:max-w-[280px]">
          <input value={c.title} onChange={(e) => setTitle(e.target.value)} className="w-full truncate bg-transparent text-[15px] font-semibold text-ink outline-none" />
          <div className="flex items-center gap-1.5 overflow-hidden whitespace-nowrap text-[11px] text-ink-3">
            {c.status === "published" ? <Badge tone="ok">● Đang chạy</Badge> : c.status === "archived" ? <Badge>Lưu trữ</Badge> : <Badge tone="warn">Bản nháp</Badge>}
            <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap">
              {saving === "saving" && <><Loader2 className="size-3 animate-spin" /> Đang lưu…</>}
              {saving === "saved" && <><Check className="size-3 text-ok" /> Đã lưu</>}
              {saving === "error" && <span className="text-bad">Lưu thất bại</span>}
            </span>
          </div>
        </div>

        {/* Center Tabs on desktop */}
        <div className="order-last w-full lg:order-none lg:mx-auto lg:w-auto">
          <Segmented<Tab>
            value={tab}
            onChange={(next) => {
              setTab(next);
              if (next === "frame") setStageMode("canvas");
            }}
            className="w-full lg:w-auto"
            options={[
              { value: "frame", label: "① Frame & bố cục" },
              { value: "theme", label: "② Giao diện" },
              { value: "share", label: "③ Chia sẻ" },
            ]}
          />
        </div>

        <div className="ml-auto flex shrink-0 items-center gap-2">
          {perms.aiCreator && (
            <span className="hidden md:inline-flex">
              <Button variant="secondary" size="sm" onClick={() => setDesignerOpen(true)}>
                <Sparkles className="size-3.5 text-brand" /> AI thiết kế khung
              </Button>
            </span>
          )}
          <Link href={`/dashboard/c/${c.id}/guests`} className="hidden h-8 items-center gap-1.5 rounded-xl border border-line bg-white px-3 text-[13px] font-medium text-ink-2 transition hover:border-brand/50 hover:text-brand lg:inline-flex">
            <Users className="size-3.5 text-brand" /> Khách & Tự động
          </Link>
          <Link href={`/dashboard/c/${c.id}/stats`} className="hidden h-8 items-center gap-1.5 rounded-xl border border-line bg-white px-3 text-[13px] font-medium text-ink-2 transition hover:border-ink-3/40 hover:text-ink xl:inline-flex">
            <BarChart3 className="size-3.5" /> Thống kê
          </Link>
          {c.status === "published" ? (
            <Button variant="dark" size="sm" onClick={() => setTab("share")}>
              <Link2 className="size-3.5" /> <span className="hidden sm:inline">Chia sẻ</span>
            </Button>
          ) : (
            <Button size="sm" onClick={() => setStatus("published")}>
              <Rocket className="size-3.5" /> Xuất bản
            </Button>
          )}
        </div>
      </div>

      {/* Mobile recommendation notice */}
      <div className="flex items-center gap-2 border-b border-line bg-brand-50/60 px-4 py-2 text-xs text-ink-2 lg:hidden">
        <Monitor className="size-4 shrink-0 text-brand" />
        <span>Mẹo: Trình thiết kế và căn khung hoạt động trực quan, chính xác nhất trên màn hình máy tính (desktop).</span>
      </div>

      {/* Single-Screen Desktop Studio Workspace */}
      <div className="grid min-h-0 flex-1 lg:grid-cols-[400px_minmax(0,1fr)] xl:grid-cols-[430px_minmax(0,1fr)]">
        {/* Left Scrollable Inspector */}
        <div className="order-2 min-w-0 space-y-4 bg-canvas p-4 sm:p-5 lg:order-1 lg:h-full lg:overflow-y-auto lg:border-r lg:border-line">
          {tab === "frame" && (
            <FrameTab
              c={c}
              setConfig={setConfig}
              perms={perms}
              selected={selected}
              setSelected={setSelected}
              onOpenDesigner={() => setDesignerOpen(true)}
              onAnalyzeLayout={analyzeLayoutWithAi}
              analyzing={analyzing}
            />
          )}
          {tab === "theme" && <ThemeTab title={c.title} frameUrl={c.config.frameUrl} theme={c.theme} setTheme={setTheme} publicStats={Boolean(c.config.publicStats)} setPublicStats={(v) => setConfig({ publicStats: v })} perms={perms} others={others} type={c.type} />}
          {tab === "share" && <ShareTab c={c} setC={setC} setConfig={setConfig} setTheme={setTheme} publicUrl={publicUrl} sharedDomains={sharedDomains} setStatus={setStatus} />}
        </div>

        {/* Right Fixed Stage (No vertical page scroll on desktop!) */}
        <div className="order-1 flex flex-col border-b border-line bg-surface-2/70 p-4 sm:p-5 lg:order-2 lg:h-full lg:min-h-0 lg:overflow-hidden lg:border-b-0">
          {showCanvasStage ? (
            <>
              <div className="mb-3 flex shrink-0 flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setSelected("photo")}
                    className={cx("flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition", selected === "photo" ? "bg-brand text-white shadow-sm" : "border border-line bg-white text-ink-2 hover:text-ink")}
                  >
                    <ImageUp className="size-3.5" /> Vùng ảnh
                  </button>
                  {c.config.texts.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setSelected(t.id)}
                      className={cx("flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition", selected === t.id ? "bg-blue-600 text-white shadow-sm" : "border border-line bg-white text-ink-2 hover:text-ink")}
                    >
                      <Type className="size-3.5" /> {t.label}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={addText}
                    disabled={c.config.texts.length >= 6}
                    className="flex cursor-pointer items-center gap-1 rounded-full border border-dashed border-ink-3/40 bg-white/80 px-3 py-1.5 text-xs font-medium text-ink-2 transition hover:border-ink hover:text-ink disabled:opacity-40"
                  >
                    <Plus className="size-3.5" /> Thêm chữ
                  </button>
                </div>

                <div className="flex items-center gap-1.5">
                  <Button variant="secondary" size="sm" onClick={analyzeLayoutWithAi} loading={analyzing} title="AI tự quét ảnh thiết kế để đặt đúng vùng ảnh tròn/vuông và vùng nhập tên">
                    <ScanSearch className="size-3.5 text-brand" /> AI nhận diện vùng
                  </Button>
                  <Button variant="secondary" size="sm" onClick={() => setStageMode("preview")}>
                    <Eye className="size-3.5" /> Xem trước
                  </Button>
                </div>
              </div>

              <div className="flex min-h-0 flex-1 items-center justify-center">
                <div
                  className="w-full"
                  style={{
                    maxWidth: `min(540px, calc((100dvh - 12.5rem) * ${c.config.width / Math.max(1, c.config.height)}))`,
                  }}
                >
                  <FramePlacer cfg={c.config} onChange={(n) => setConfig(n)} selected={selected} onSelect={setSelected} />
                </div>
              </div>

              <div className="mt-2.5 flex shrink-0 items-center justify-between text-[11.5px] text-ink-3">
                <span>Kéo các góc để phóng to kính lúp 3× căn chính xác từng pixel · Phím mũi tên để dịch 1px</span>
                <span className="font-mono">{c.config.width}×{c.config.height}px</span>
              </div>
            </>
          ) : (
            <>
              <div className="mb-3 flex shrink-0 items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  {tab === "frame" && (
                    <Button variant="secondary" size="sm" onClick={() => setStageMode("canvas")}>
                      <ArrowLeft className="size-3.5" /> Quay lại chỉnh bố cục
                    </Button>
                  )}
                  <span className="flex items-center gap-1.5 text-sm font-semibold text-ink">
                    <Eye className="size-4 text-brand" /> Xem trước trực tiếp
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <Segmented value={device} onChange={setDevice} options={[{ value: "mobile", label: <Smartphone className="size-4" /> }, { value: "desktop", label: <Laptop className="size-4" /> }]} />
                  <a href={`/f/${c.slug}`} target="_blank" className="rounded-lg border border-line bg-white p-2 text-ink-3 transition hover:text-ink" title="Mở tab mới">
                    <Link2 className="size-4" />
                  </a>
                </div>
              </div>
              <PreviewFrame id={c.id} device={device} iframeRef={iframe} reloadKey={frameKey} />
            </>
          )}
        </div>
      </div>

      <AiFrameDesigner
        open={designerOpen}
        defaultType={c.type}
        campaignTitle={c.title}
        onClose={() => setDesignerOpen(false)}
        onApply={handleGeneratedFrame}
      />
    </div>
  );
}

function PreviewFrame({ id, device, iframeRef, reloadKey }: { id: string; device: "mobile" | "desktop"; iframeRef: React.RefObject<HTMLIFrameElement | null>; reloadKey?: string }) {
  const { ref, scaleFor } = useFitBox();
  const pad = device === "mobile" ? 24 : 0;
  const vw = device === "mobile" ? 390 : 1280;
  const vh = device === "mobile" ? 780 : 820;
  const scale = scaleFor(vw + pad, vh + pad);
  return (
    <div ref={ref} className="w-full lg:min-h-0 lg:flex-1">
      <div className="mx-auto overflow-hidden" style={{ width: (vw + pad) * scale, height: (vh + pad) * scale }}>
        <div style={{ transform: `scale(${scale})`, transformOrigin: "top left", width: vw + pad }}>
          <div className={cx("bg-ink shadow-lift", device === "mobile" ? "rounded-[44px] p-3" : "rounded-xl p-0")}>
            <iframe key={reloadKey} ref={iframeRef} src={`/preview/${id}`} title="Xem trước" className={cx("block bg-white", device === "mobile" ? "rounded-[34px]" : "rounded-xl")} style={{ width: vw, height: vh }} />
          </div>
        </div>
      </div>
    </div>
  );
}

/* ---------------- Frame tab ---------------- */
function FrameTab({
  c,
  setConfig,
  perms,
  selected,
  setSelected,
  onOpenDesigner,
  onAnalyzeLayout,
  analyzing,
}: {
  c: CampaignPublic;
  setConfig: (p: Partial<FrameConfig>) => void;
  perms: Features;
  selected: string | null;
  setSelected: (s: string | null) => void;
  onOpenDesigner: () => void;
  onAnalyzeLayout: () => void;
  analyzing: boolean;
}) {
  const cfg = c.config;
  const toast = useToast();
  const [uploading, setUploading] = useState(false);
  const [needsCutout, setNeedsCutout] = useState(false);
  const [cutMode, setCutMode] = useState<"smart" | "exact">("smart");
  const [tolerance, setTolerance] = useState(36);
  const [feather, setFeather] = useState(1);
  const [cutting, setCutting] = useState(false);
  const [undoFrameUrl, setUndoFrameUrl] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  async function applyFrame(url: string, auto = true) {
    try {
      const img = await loadImage(url);
      let W = img.naturalWidth || 1080, H = img.naturalHeight || 1080;
      const k = Math.min(1, 3000 / Math.max(W, H));
      W = Math.round(W * k); H = Math.round(H * k);
      const next: Partial<FrameConfig> = { frameUrl: url, width: W, height: H };
      if (auto) {
        const slot = detectTransparentSlot(img, W, H);
        if (slot) {
          next.photo = { ...cfg.photo, enabled: true, layer: "below", ...slot };
          setNeedsCutout(false);
          toast("✨ Đã tự nhận diện vùng đặt ảnh trong suốt");
        } else {
          setNeedsCutout(true);
          if (c.type === "avatar") {
            next.photo = { ...cfg.photo, enabled: true, x: Math.round(W * 0.2), y: Math.round(H * 0.2), w: Math.round(W * 0.6), h: Math.round(H * 0.6), layer: "above" };
          }
          toast("Ảnh chưa có vùng trong suốt — bấm AI nhận diện vùng hoặc AI xoá nền bên dưới");
        }
        next.texts = cfg.texts.map((t) => ({ ...t, x: Math.min(t.x, W - 20), y: Math.min(t.y, H - 20), maxWidth: Math.min(t.maxWidth, W) }));
      }
      setConfig(next);
    } catch {
      toast("Không tải được frame", "bad");
    }
  }

  async function onUpload(f?: File) {
    if (!f) return;
    setUploading(true);
    try {
      const { url } = await uploadFile(f);
      setUndoFrameUrl(null);
      await applyFrame(url);
    } catch (e) {
      toast((e as Error).message, "bad");
    } finally {
      setUploading(false);
    }
  }

  async function runAiSlotCutout() {
    if (!cfg.frameUrl) {
      toast("Hãy tải ảnh frame lên trước", "bad");
      return;
    }
    setCutting(true);
    try {
      const sourceUrl = undoFrameUrl ?? cfg.frameUrl;
      const img = await loadImage(sourceUrl);
      const blob = await eraseSlotBackground(img, cfg.width, cfg.height, cfg.photo, {
        mode: cutMode,
        tolerance,
        feather,
      });
      const fd = new FormData();
      fd.append("file", blob, `cutout-${Date.now()}.png`);
      const { url } = await api<{ url: string }>("/api/upload", { method: "POST", body: fd });
      if (!undoFrameUrl) setUndoFrameUrl(cfg.frameUrl);
      setConfig({
        frameUrl: url,
        photo: { ...cfg.photo, enabled: true, layer: "below" },
      });
      setNeedsCutout(false);
      toast("Đã xoá nền vùng ảnh thành công và chuyển ảnh khách ra phía sau khung!");
    } catch (e) {
      toast((e as Error).message || "Không thể xoá nền vùng ảnh", "bad");
    } finally {
      setCutting(false);
    }
  }

  function restoreOriginalFrame() {
    if (!undoFrameUrl) return;
    setConfig({ frameUrl: undoFrameUrl });
    setUndoFrameUrl(null);
    toast("Đã khôi phục ảnh frame gốc");
  }

  const updText = (id: string, p: Partial<TextField>) => setConfig({ texts: cfg.texts.map((t) => (t.id === id ? { ...t, ...p } : t)) });
  const sel = cfg.texts.find((t) => t.id === selected);

  return (
    <div className="space-y-4">
      <section className="rounded-2xl border border-line bg-white p-4 shadow-soft">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-ink">File frame & Thiết kế AI</h3>
            <p className="mt-0.5 text-xs text-ink-3">Tải PNG/JPG hoặc tự vẽ khung & thiệp bằng AI.</p>
          </div>
          <Button size="sm" onClick={() => fileRef.current?.click()} loading={uploading}><Upload className="size-3.5" /> Tải lên</Button>
          <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => { onUpload(e.target.files?.[0]); e.target.value = ""; }} />
        </div>

        <div className={cx("mt-3 grid gap-2", perms.aiCreator ? "grid-cols-2" : "grid-cols-1")}>
          {perms.aiCreator && (
            <Button variant="secondary" size="sm" onClick={onOpenDesigner} className="w-full justify-center px-2.5 text-xs">
              <Sparkles className="size-3.5 shrink-0 text-brand" /> AI vẽ khung
            </Button>
          )}
          <Button variant="secondary" size="sm" onClick={onAnalyzeLayout} loading={analyzing} className="w-full justify-center px-2.5 text-xs">
            <ScanSearch className="size-3.5 shrink-0 text-brand" /> AI quét vùng
          </Button>
        </div>

        {needsCutout && (
          <div className="mt-3 flex flex-col gap-2 rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-xs text-amber-900">
            <span>Ảnh chưa có ô trong suốt (ví dụ JPG hoặc ô trống chưa xoá nền). Kéo vùng ảnh bên phải rồi bấm xoá nền.</span>
            <Button size="sm" onClick={runAiSlotCutout} loading={cutting} className="w-fit">
              <Eraser className="size-3.5" /> AI xoá nền vùng ảnh ngay
            </Button>
          </div>
        )}

        <div className="mt-3 flex gap-2 overflow-x-auto scrollbar-none">
          {SAMPLES.map((s) => (
            <button key={s.url} onClick={() => { setUndoFrameUrl(null); applyFrame(s.url); }} className={cx("shrink-0 cursor-pointer rounded-xl border-2 p-1 text-center transition", cfg.frameUrl === s.url ? "border-brand" : "border-line hover:border-ink-3/40")}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={s.url} alt="" className="checker h-14 w-14 rounded-lg object-contain" />
              <span className="mt-1 block text-[10.5px] font-medium text-ink-2">{s.label}</span>
            </button>
          ))}
        </div>
      </section>

      <section className="rounded-2xl border border-line bg-white p-4 shadow-soft">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-ink">{sel ? `Chỉnh trường: ${sel.label}` : "Tuỳ chỉnh vùng ảnh"}</h3>
          <span className="text-[11px] text-ink-3">{sel ? "Văn bản" : "Khung ảnh"}</span>
        </div>

        {(selected === "photo" || !selected) && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div><div className="text-sm font-semibold">Cho khách tải ảnh</div><div className="text-xs text-ink-3">Tắt nếu thiệp chỉ cần nhập tên</div></div>
              <Switch checked={cfg.photo.enabled} onChange={(v) => setConfig({ photo: { ...cfg.photo, enabled: v } })} />
            </div>
            {cfg.photo.enabled && (
              <div className="space-y-3.5">
                <Field label="Hình dạng vùng ảnh">
                  <Segmented className="w-full" value={cfg.photo.shape} onChange={(v) => setConfig({ photo: { ...cfg.photo, shape: v } })} options={[{ value: "rect", label: "Vuông" }, { value: "rounded", label: "Bo góc" }, { value: "circle", label: "Tròn" }]} />
                </Field>
                <Field label="Lớp ảnh" hint="'Dưới frame' cho PNG trong suốt">
                  <Segmented className="w-full" value={cfg.photo.layer} onChange={(v) => setConfig({ photo: { ...cfg.photo, layer: v } })} options={[{ value: "below", label: "Dưới frame" }, { value: "above", label: "Trên frame" }]} />
                </Field>
                <div className="grid grid-cols-4 gap-2">
                  {(["x", "y", "w", "h"] as const).map((k) => (
                    <Field key={k} label={k.toUpperCase()}>
                      <Input type="number" value={Math.round(cfg.photo[k])} onChange={(e) => setConfig({ photo: { ...cfg.photo, [k]: Math.max(k === "w" || k === "h" ? 20 : -5000, +e.target.value || 0) } })} className="h-9 px-2 text-center text-xs" />
                    </Field>
                  ))}
                </div>

                {/* AI Slot Background Eraser / Hole Punch */}
                <div className="space-y-3 rounded-2xl border border-line bg-canvas p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-1.5 text-sm font-semibold text-ink">
                        <Eraser className="size-4 shrink-0 text-brand" /> AI xoá nền vùng ảnh (Đục lỗ trong suốt)
                      </div>
                      <p className="mt-0.5 text-xs text-ink-3">
                        Dùng khi ảnh tải lên là JPG hoặc có ô trống chưa xoá nền — AI sẽ đục lỗ trong suốt đúng vùng bạn chọn.
                      </p>
                    </div>
                  </div>

                  <div className="space-y-3">
                    <Field label="Chế độ xoá nền">
                      <Segmented
                        className="w-full"
                        value={cutMode}
                        onChange={setCutMode}
                        options={[
                          { value: "smart", label: "AI nhận diện nền" },
                          { value: "exact", label: "Đục lỗ đúng hình" },
                        ]}
                      />
                    </Field>
                    {cutMode === "smart" ? (
                      <Field label={`Độ nhạy xoá nền: ${tolerance}`} hint="Tăng nếu còn viền màu nhạt quanh ô">
                        <input
                          type="range"
                          min={14}
                          max={72}
                          value={tolerance}
                          onChange={(e) => setTolerance(+e.target.value)}
                          className="mt-2 w-full"
                        />
                      </Field>
                    ) : (
                      <Field label={`Làm mềm viền: ${feather}px`} hint="0px = cắt sắc nét hoàn toàn">
                        <input
                          type="range"
                          min={0}
                          max={10}
                          value={feather}
                          onChange={(e) => setFeather(+e.target.value)}
                          className="mt-2 w-full"
                        />
                      </Field>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <Button size="sm" onClick={runAiSlotCutout} loading={cutting} disabled={!cfg.frameUrl}>
                      <Wand2 className="size-3.5" /> Xoá nền vùng đang chọn
                    </Button>
                    {undoFrameUrl && (
                      <Button variant="secondary" size="sm" onClick={restoreOriginalFrame}>
                        <RotateCcw className="size-3.5" /> Khôi phục ảnh gốc
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {sel && (
          <div className="mt-4 space-y-3.5 border-t border-line pt-4">
            <div className="grid grid-cols-2 gap-2.5">
              <Field label="Nhãn hiển thị"><Input className="h-9 text-sm" value={sel.label} onChange={(e) => updText(sel.id, { label: e.target.value })} /></Field>
              <Field label="Gợi ý (placeholder)"><Input className="h-9 text-sm" value={sel.placeholder} onChange={(e) => updText(sel.id, { placeholder: e.target.value })} /></Field>
            </div>
            <Field label="Font chữ">
              <Select value={sel.font} onChange={(e) => updText(sel.id, { font: e.target.value as FontId })}>
                {(Object.keys(FONTS) as FontId[]).map((f) => <option key={f} value={f}>{FONTS[f].label}</option>)}
              </Select>
            </Field>
            <div className="grid grid-cols-[1fr_auto] gap-3">
              <Field label={`Cỡ chữ: ${Math.round(sel.fontSize)}px`}>
                <input type="range" min={12} max={Math.round(cfg.width * 0.15)} value={sel.fontSize} onChange={(e) => updText(sel.id, { fontSize: +e.target.value })} className="mt-3 w-full" />
              </Field>
              <Field label="Màu"><input type="color" value={sel.color} onChange={(e) => updText(sel.id, { color: e.target.value })} className="h-10 w-12" /></Field>
            </div>
            <Field label="Căn lề">
              <Segmented className="w-full" value={sel.align} onChange={(v) => updText(sel.id, { align: v })} options={[{ value: "left", label: "Trái" }, { value: "center", label: "Giữa" }, { value: "right", label: "Phải" }]} />
            </Field>
            <Field label="Độ đậm">
              <Segmented className="w-full" value={String(sel.weight)} onChange={(v) => updText(sel.id, { weight: +v })} options={[{ value: "400", label: "Thường" }, { value: "600", label: "Vừa" }, { value: "700", label: "Đậm" }, { value: "800", label: "Rất đậm" }]} />
            </Field>
            <Field label={`Chiều rộng tối đa: ${Math.round(sel.maxWidth)}px`} hint="Chữ dài sẽ tự thu nhỏ để vừa khung">
              <input type="range" min={100} max={cfg.width} value={sel.maxWidth} onChange={(e) => updText(sel.id, { maxWidth: +e.target.value })} className="mt-3 w-full" />
            </Field>
            <Field label="Giá trị mặc định" hint="Để trống nếu khách tự nhập"><Input value={sel.defaultValue} onChange={(e) => updText(sel.id, { defaultValue: e.target.value })} /></Field>
            <TextEffectsPanel t={sel} upd={(p) => updText(sel.id, p)} />
            <div className="flex flex-wrap items-center gap-4 pt-1">
              <label className="flex items-center gap-2 text-sm"><Switch checked={sel.uppercase} onChange={(v) => updText(sel.id, { uppercase: v })} /> In hoa</label>
              <label className="flex items-center gap-2 text-sm"><Switch checked={sel.required} onChange={(v) => updText(sel.id, { required: v })} /> Bắt buộc</label>
              <Button variant="danger" size="sm" className="ml-auto" onClick={() => { setConfig({ texts: cfg.texts.filter((t) => t.id !== sel.id) }); setSelected(null); }}><Trash2 className="size-3.5" /> Xoá trường</Button>
            </div>
          </div>
        )}
      </section>

      <section className="rounded-2xl border border-line bg-white p-5 shadow-soft">
        <h3 className="flex items-center gap-2 font-semibold"><Wand2 className="size-4 text-brand" /> Tính năng AI cho khách</h3>
        <p className="text-sm text-ink-3">Chạy trên thiết bị của khách bằng mô hình mã nguồn mở (MediaPipe). Ảnh không được tải lên máy chủ.</p>
        <div className="mt-4 divide-y divide-line">
          {[
            { k: "face" as const, t: "Tự căn khuôn mặt", d: "Nhận diện mặt và căn vào giữa khung ảnh", perm: perms.aiFace },
            { k: "background" as const, t: "Tách / thay nền", d: "Xoá phông, thay nền màu, làm mờ hậu cảnh", perm: perms.aiBackground },
            { k: "filters" as const, t: "Bộ lọc màu", d: "7 preset: Tươi sáng, Ấm áp, Film, Đen trắng…", perm: true },
            { k: "caption" as const, t: "AI viết caption", d: "Gợi ý caption đăng social kèm hashtag", perm: perms.aiCaption },
          ].map((o) => (
            <div key={o.k} className="flex items-center justify-between gap-4 py-3">
              <div>
                <div className="flex items-center gap-2 text-sm font-medium">{o.t}{!o.perm && <Badge tone="warn"><Lock className="size-3" /> Gói cao hơn</Badge>}</div>
                <div className="text-xs text-ink-3">{o.d}</div>
              </div>
              <Switch checked={cfg.ai[o.k] && o.perm} disabled={!o.perm} onChange={(v) => setConfig({ ai: { ...cfg.ai, [o.k]: v } })} />
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-4 rounded-2xl border border-line bg-white p-4 shadow-soft">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Màu nền canvas" hint="Hiện ở vùng trong suốt">
            <div className="flex items-center gap-2 rounded-xl border border-line p-1.5">
              <input type="color" value={cfg.bgFill} onChange={(e) => setConfig({ bgFill: e.target.value })} className="h-7 w-9 shrink-0" />
              <span className="truncate font-mono text-xs text-ink-3">{cfg.bgFill}</span>
            </div>
          </Field>
          <Field label="Định dạng tải về">
            <Segmented className="w-full" value={cfg.format} onChange={(v) => setConfig({ format: v })} options={[{ value: "png", label: "PNG" }, { value: "jpg", label: "JPG (nhẹ)" }]} />
          </Field>
        </div>
        <div className="flex items-center justify-between gap-3 border-t border-line pt-3">
          <div>
            <div className="text-sm font-medium text-ink">Ghi nhận tên khách</div>
            <div className="text-xs text-ink-3">Lưu tên đã nhập vào thống kê</div>
          </div>
          <Switch checked={cfg.collectNames} onChange={(v) => setConfig({ collectNames: v })} />
        </div>
      </section>
    </div>
  );
}

/* ---------------- Theme tab ---------------- */
function ImagePick({ label, value, onChange, hint }: { label: string; value: string; onChange: (u: string) => void; hint?: string }) {
  const ref = useRef<HTMLInputElement>(null);
  const [loading, setLoading] = useState(false);
  const toast = useToast();
  return (
    <Field label={label} hint={hint}>
      <div className="flex items-center gap-3">
        <div className="checker grid size-14 shrink-0 place-items-center overflow-hidden rounded-xl border border-line">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {value ? <img src={value} alt="" className="size-full object-contain" /> : <ImageUp className="size-5 text-ink-3" />}
        </div>
        <Button variant="secondary" size="sm" loading={loading} onClick={() => ref.current?.click()}>Tải lên</Button>
        {value && <Button variant="ghost" size="sm" onClick={() => onChange("")}><X className="size-3.5" /> Xoá</Button>}
        <input ref={ref} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (!f) return;
          setLoading(true);
          try { onChange((await uploadFile(f)).url); } catch (err) { toast((err as Error).message, "bad"); } finally { setLoading(false); }
        }} />
      </div>
    </Field>
  );
}

const COEDITOR_CHIPS = [
  "Viết lại tiêu đề & lời dẫn thu hút hơn",
  "Đổi sang phong cách Gala tối sang trọng",
  "Tạo hashtag & caption mẫu sẵn cho khách",
  "Đổi sang tông màu trẻ trung, năng động",
];

function ThemeTab({ title, frameUrl, theme, setTheme, publicStats, setPublicStats, perms, others, type }: { title: string; frameUrl: string; theme: Theme; setTheme: (p: Partial<Theme>) => void; publicStats: boolean; setPublicStats: (v: boolean) => void; perms: Features; others: OtherCampaign[]; type: string }) {
  const ds = { ...DEFAULT_DESIGN, ...theme.design };
  const setDesign = (p: Partial<Design>) => setTheme({ design: { ...ds, ...p } });
  const ld = { ...DEFAULT_LANDING, ...(theme.landing || {}) };
  const setLanding = (p: Partial<LandingConfig>) => setTheme({ landing: { ...ld, ...p } });
  const toast = useToast();
  const [aiInput, setAiInput] = useState("");
  const [aiBusy, setAiBusy] = useState(false);
  const [extracting, setExtracting] = useState(false);

  async function autoPaletteFromFrame() {
    if (!frameUrl) {
      toast("Hãy tải ảnh frame ở bước ① trước", "bad");
      return;
    }
    setExtracting(true);
    try {
      const img = await loadImage(frameUrl);
      const pal = extractPaletteFromImage(img);
      if (!pal) {
        toast("Không trích xuất được màu nổi bật từ frame này", "bad");
      } else {
        setTheme(pal);
        toast("Đã tự động phối màu trang theo ảnh frame!");
      }
    } catch {
      toast("Không đọc được ảnh frame để phối màu", "bad");
    } finally {
      setExtracting(false);
    }
  }

  async function runCoEditor(override?: string) {
    const prompt = (override ?? aiInput).trim();
    if (prompt.length < 3) return;
    setAiBusy(true);
    try {
      const res = await api<{
        result: {
          template: TemplateId;
          primary: string;
          secondary: string;
          background: string;
          text: string;
          font: FontId;
          bgStyle: BgStyle;
          headline: string;
          subheadline: string;
          ctaText: string;
          hashtag: string;
          caption: string;
          summary: string;
        };
      }>("/api/ai/campaign", {
        method: "POST",
        json: {
          prompt,
          mode: "refine",
          current: {
            title,
            type: type === "invitation" ? "invitation" : "avatar",
            headline: theme.headline,
            subheadline: theme.subheadline,
            hashtag: theme.hashtag,
            template: theme.template,
          },
        },
      });
      const r = res.result;
      const safeTpl = TEMPLATES[r.template]?.premium && !perms.premiumTemplates ? theme.template : r.template;
      setTheme({
        template: safeTpl,
        primary: r.primary,
        secondary: r.secondary,
        background: r.background,
        text: r.text,
        font: r.font,
        bgStyle: r.bgStyle,
        headline: r.headline,
        subheadline: r.subheadline,
        ctaText: r.ctaText,
        hashtag: r.hashtag,
        caption: r.caption,
      });
      setAiInput("");
      toast(r.summary || "AI đã cập nhật giao diện & nội dung!");
    } catch (e) {
      toast((e as Error).message, "bad");
    } finally {
      setAiBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      {perms.aiCreator && (
      <section className="rounded-2xl border border-line bg-white p-5 shadow-soft">
        <div className="flex items-center justify-between gap-2">
          <h3 className="flex items-center gap-2 font-semibold text-ink">
            <Sparkles className="size-4 text-brand" /> Trợ lý AI tinh chỉnh nhanh
          </h3>
          <Badge tone="brand">v2 AI</Badge>
        </div>
        <p className="mt-1 text-xs text-ink-3">Nhập yêu cầu bằng tiếng Việt để AI tự đổi màu, chọn mẫu, viết lại tiêu đề và caption mẫu ngay lập tức.</p>
        <div className="mt-3 flex items-center gap-2">
          <Input
            value={aiInput}
            onChange={(e) => setAiInput(e.target.value)}
            placeholder="Gõ hoặc nói: Đổi sang tông xanh công nghệ..."
            className="h-10 text-sm"
            onKeyDown={(e) => e.key === "Enter" && runCoEditor()}
          />
          <VoiceMic value={aiInput} onValueChange={setAiInput} className="h-10 shrink-0 px-2.5" />
          <Button size="md" loading={aiBusy} disabled={aiInput.trim().length < 3} onClick={() => runCoEditor()} className="shrink-0">
            <Wand2 className="size-4" /> Áp dụng
          </Button>
        </div>
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {COEDITOR_CHIPS.map((chip) => (
            <button
              key={chip}
              type="button"
              disabled={aiBusy}
              onClick={() => runCoEditor(chip)}
              className="cursor-pointer rounded-full border border-line bg-canvas px-2.5 py-1 text-[11.5px] text-ink-2 transition hover:border-brand/40 hover:bg-brand-50/50 hover:text-ink disabled:opacity-50"
            >
              {chip}
            </button>
          ))}
        </div>
      </section>
      )}

      <section className="rounded-2xl border border-line bg-white p-5 shadow-soft">
        <h3 className="font-semibold">Giao diện mẫu</h3>
        <p className="text-sm text-ink-3">Chọn mẫu sẽ áp bảng màu gợi ý — bạn vẫn tuỳ biến lại được bên dưới.</p>
        <div className="mt-4 grid grid-cols-2 gap-2.5">
          {(Object.keys(TEMPLATES) as TemplateId[]).map((id) => {
            const locked = TEMPLATES[id].premium && !perms.premiumTemplates;
            return (
              <button key={id} disabled={locked} onClick={() => setTheme({ template: id, ...TEMPLATE_PRESETS[id] })} className={cx("rounded-2xl border-2 p-1.5 text-left disabled:opacity-50", theme.template === id ? "border-brand" : "border-transparent hover:border-line")}>
                <TemplateThumb id={id} />
                <div className="flex items-center justify-between px-1 pt-2 text-sm font-semibold">{TEMPLATES[id].name}{locked && <Lock className="size-3.5 text-ink-3" />}</div>
              </button>
            );
          })}
        </div>
      </section>

      <section className="rounded-2xl border border-line bg-white p-5 shadow-soft">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-semibold">Thương hiệu</h3>
          <Button variant="secondary" size="sm" loading={extracting} onClick={autoPaletteFromFrame}>
            <Palette className="size-3.5 text-brand" /> Tự phối màu từ frame
          </Button>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          {PALETTES.map((p) => (
            <button key={p.p + p.b} onClick={() => setTheme({ primary: p.p, background: p.b, text: p.t })} className="flex overflow-hidden rounded-full ring-1 ring-line transition hover:scale-105" title="Áp dụng bảng màu">
              <span className="size-7" style={{ background: p.p }} /><span className="size-7" style={{ background: p.b }} />
            </button>
          ))}
        </div>
        <div className="mt-4 grid grid-cols-2 gap-2.5">
          {([["primary", "Màu chủ đạo"], ["secondary", "Màu phụ"], ["background", "Màu nền"], ["text", "Màu chữ"]] as const).map(([k, l]) => (
            <Field key={k} label={l}>
              <div className="flex items-center gap-2 rounded-xl border border-line p-1.5"><input type="color" value={theme[k]} onChange={(e) => setTheme({ [k]: e.target.value })} className="h-7 w-9 shrink-0" /><span className="truncate font-mono text-xs text-ink-3">{theme[k]}</span></div>
            </Field>
          ))}
        </div>
        <Field label="Kiểu nền trang" className="mt-4">
          <Segmented<BgStyle> className="w-full" value={theme.bgStyle} onChange={(v) => setTheme({ bgStyle: v })} options={[{ value: "solid", label: "Màu trơn" }, { value: "gradient", label: "Gradient" }, { value: "mesh", label: "Mesh" }, { value: "image", label: "Ảnh nền" }]} />
        </Field>
        {theme.bgStyle === "image" && !theme.coverUrl && <p className="mt-2 text-xs text-amber-700">Tải “Ảnh bìa” bên dưới để dùng làm ảnh nền.</p>}
        <div className="mt-4 space-y-3.5">
          <div className="grid grid-cols-2 gap-3">
            <Field label="Font chữ trang">
              <Select value={theme.font} onChange={(e) => setTheme({ font: e.target.value as FontId })}>
                {(Object.keys(FONTS) as FontId[]).map((f) => <option key={f} value={f}>{FONTS[f].label}</option>)}
              </Select>
            </Field>
            <Field label={`Bo góc: ${theme.radius}px`}>
              <input type="range" min={0} max={36} value={theme.radius} onChange={(e) => setTheme({ radius: +e.target.value })} className="mt-3 w-full" />
            </Field>
          </div>
          <ImagePick label="Logo" value={theme.logoUrl} onChange={(u) => setTheme({ logoUrl: u })} hint="PNG nền trong suốt" />
          <ImagePick label="Ảnh bìa / ảnh nền" value={theme.coverUrl} onChange={(u) => setTheme({ coverUrl: u })} hint="Dải bìa của mẫu Bold, kiểu nền “Ảnh nền” & ảnh khi chia sẻ link" />
        </div>
      </section>

      <section className="space-y-4 rounded-2xl border border-line bg-white p-5 shadow-soft">
        <h3 className="font-semibold">Nội dung</h3>
        <Field label="Tiêu đề lớn"><Input value={theme.headline} onChange={(e) => setTheme({ headline: e.target.value })} maxLength={140} /></Field>
        <Field label="Mô tả ngắn"><Textarea rows={2} value={theme.subheadline} onChange={(e) => setTheme({ subheadline: e.target.value })} maxLength={400} /></Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Nút kêu gọi"><Input value={theme.ctaText} onChange={(e) => setTheme({ ctaText: e.target.value })} maxLength={40} /></Field>
          <Field label="Hashtag chiến dịch"><Input value={theme.hashtag} onChange={(e) => setTheme({ hashtag: e.target.value })} placeholder="#GODA2026 #ProudToBe" maxLength={120} /></Field>
        </div>
        <Field label="Caption mẫu gợi ý cho khách" hint="Hiện sau khi khách tải ảnh, có nút sao chép. AI caption sẽ dựa trên thông điệp này."><Textarea rows={3} value={theme.caption} onChange={(e) => setTheme({ caption: e.target.value })} maxLength={600} /></Field>
        <Field label="Footer"><Textarea rows={2} value={theme.footerText} onChange={(e) => setTheme({ footerText: e.target.value })} maxLength={300} /></Field>
      </section>

      <section className="space-y-4 rounded-2xl border border-line bg-white p-5 shadow-soft">
        <div>
          <h3 className="font-semibold">Trang Landing sự kiện & Hiệu ứng lan toả</h3>
          <p className="mt-0.5 text-xs text-ink-3">Biến link chiến dịch (VD: <code className="rounded bg-stone-100 px-1">ten.khunghinh.app</code>) thành trang sự kiện sống động với đồng hồ đếm ngược, thông tin event và thông báo realtime.</p>
        </div>

        <div className="divide-y divide-line rounded-xl border border-line bg-canvas/50 px-3.5">
          {[
            { k: "showLiveCount" as const, t: "Bộ đếm người đã tham gia", d: "Hiện huy hiệu số lượt tạo ảnh trực tiếp" },
            { k: "showLiveToast" as const, t: "Thông báo realtime người vừa tạo", d: "Hiện thông báo nhỏ góc màn hình (ẩn thông tin nhạy cảm)" },
            { k: "showQuickShare" as const, t: "Thanh chia sẻ nhanh (Link / Caption / FB)", d: "Giúp khách sao chép caption & chia sẻ trang sự kiện 1 chạm" },
            { k: "showCountdown" as const, t: "Đồng hồ đếm ngược sự kiện", d: "Đếm ngược Ngày : Giờ : Phút : Giây theo thời gian bên dưới" },
          ].map((o) => (
            <div key={o.k} className="flex items-center justify-between gap-3 py-2.5">
              <div className="min-w-0">
                <div className="text-xs font-semibold text-ink">{o.t}</div>
                <div className="text-[11px] text-ink-3">{o.d}</div>
              </div>
              <Switch checked={Boolean(ld[o.k])} onChange={(v) => setLanding({ [o.k]: v })} />
            </div>
          ))}
          <div className="flex items-center justify-between gap-3 py-2.5">
            <div className="min-w-0">
              <div className="text-xs font-semibold text-ink">Nút xem báo cáo lan toả công khai</div>
              <div className="text-[11px] text-ink-3">Gắn nút mở dashboard thống kê (/r/...) ngay trên trang landing</div>
            </div>
            <Switch
              checked={Boolean(ld.showPublicReport && publicStats)}
              onChange={(v) => {
                setLanding({ showPublicReport: v });
                if (v && !publicStats) setPublicStats(true);
              }}
            />
          </div>
        </div>

        <div className="space-y-3 pt-1">
          <div className="grid grid-cols-2 gap-2.5">
            <Field label="Thời gian sự kiện" hint="Dùng cho đếm ngược">
              <Input type="datetime-local" className="h-9 px-2 text-xs" value={ld.eventDate} onChange={(e) => setLanding({ eventDate: e.target.value })} />
            </Field>
            <Field label="Chữ hiển thị thời gian" hint="Tuỳ chọn (VD: 18:30 · 25/12)">
              <Input className="h-9 text-xs" value={ld.eventDateLabel} onChange={(e) => setLanding({ eventDateLabel: e.target.value })} placeholder="18:30 · Thứ Sáu, 25/12" maxLength={100} />
            </Field>
          </div>
          <Field label="Địa điểm tổ chức">
            <Input className="h-9 text-sm" value={ld.eventLocation} onChange={(e) => setLanding({ eventLocation: e.target.value })} placeholder="VD: Tầng 8, FPT Tower, Cầu Giấy, Hà Nội" maxLength={160} />
          </Field>
          <Field label="Link Google Maps (tuỳ chọn)">
            <Input className="h-9 font-mono text-xs" value={ld.eventMapUrl} onChange={(e) => setLanding({ eventMapUrl: e.target.value })} placeholder="https://maps.google.com/..." maxLength={500} />
          </Field>
          <Field label="Thông tin nổi bật / Lịch trình / Dresscode">
            <Textarea rows={2} className="text-sm" value={ld.eventNote} onChange={(e) => setLanding({ eventNote: e.target.value })} placeholder="VD: Dresscode: Trắng & Vàng Gold · Check-in nhận quà lúc 18:00" maxLength={500} />
          </Field>
          <div className="grid grid-cols-2 gap-2.5">
            <Field label="Nút hành động chính">
              <Input className="h-9 text-xs" value={ld.ctaBannerLabel} onChange={(e) => setLanding({ ctaBannerLabel: e.target.value })} placeholder="VD: Đăng ký tham dự" maxLength={50} />
            </Field>
            <Field label="Link nút hành động">
              <Input className="h-9 font-mono text-xs" value={ld.ctaBannerUrl} onChange={(e) => setLanding({ ctaBannerUrl: e.target.value })} placeholder="https://..." maxLength={500} />
            </Field>
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-line bg-white p-5 shadow-soft">
        <div className="flex items-center justify-between">
          <h3 className="font-semibold">Liên kết</h3>
          <Button variant="secondary" size="sm" disabled={theme.links.length >= 8} onClick={() => setTheme({ links: [...theme.links, { label: "Website", url: "https://" }] })}><Plus className="size-3.5" /> Thêm</Button>
        </div>
        <div className="mt-3 space-y-2">
          {theme.links.length === 0 && <p className="text-sm text-ink-3">Thêm link website, fanpage, đăng ký sự kiện, chỉ đường…</p>}
          {theme.links.map((l, i) => (
            <div key={i} className="flex min-w-0 items-center gap-2">
              <Input className="h-9 w-28 shrink-0 px-2.5 text-xs" value={l.label} onChange={(e) => setTheme({ links: theme.links.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)) })} />
              <Input className="h-9 min-w-0 flex-1 px-2.5 text-xs" value={l.url} onChange={(e) => setTheme({ links: theme.links.map((x, j) => (j === i ? { ...x, url: e.target.value } : x)) })} />
              <Button variant="ghost" size="sm" className="h-9 px-2" onClick={() => setTheme({ links: theme.links.filter((_, j) => j !== i) })}><Trash2 className="size-4" /></Button>
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-5 rounded-2xl border border-line bg-white p-5 shadow-soft">
        <div>
          <h3 className="font-semibold">Tự thiết kế</h3>
          <p className="text-sm text-ink-3">Tinh chỉnh chi tiết — áp dụng lên bất kỳ mẫu nào. Chọn mẫu “Tự thiết kế” để bắt đầu từ trang trắng.</p>
        </div>
        <div className="space-y-3.5">
          <Field label="Kiểu khối (thanh công cụ, liên kết)">
            <Segmented className="w-full" value={ds.surface} onChange={(v) => setDesign({ surface: v })} options={[{ value: "auto", label: "Theo mẫu" }, { value: "glass", label: "Kính" }, { value: "solid", label: "Đặc" }, { value: "outline", label: "Viền" }, { value: "none", label: "Không" }]} />
          </Field>
          <Field label="Kiểu nút Tải về">
            <Segmented className="w-full" value={ds.button} onChange={(v) => setDesign({ button: v })} options={[{ value: "auto", label: "Theo mẫu" }, { value: "solid", label: "Đặc" }, { value: "pill", label: "Bo tròn" }, { value: "outline", label: "Viền" }]} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Căn lề nội dung">
              <Segmented className="w-full" value={ds.align} onChange={(v) => setDesign({ align: v })} options={[{ value: "auto", label: "Trái" }, { value: "center", label: "Giữa" }]} />
            </Field>
            <Field label={`Cỡ tiêu đề: ${Math.round(ds.headlineScale * 100)}%`}>
              <input type="range" min={0.7} max={1.6} step={0.05} value={ds.headlineScale} onChange={(e) => setDesign({ headlineScale: +e.target.value })} className="mt-3 w-full" />
            </Field>
          </div>
          <Field label="Độ đậm tiêu đề">
            <Segmented className="w-full" value={String(ds.headlineWeight)} onChange={(v) => setDesign({ headlineWeight: +v })} options={[{ value: "0", label: "Theo mẫu" }, { value: "400", label: "Thường" }, { value: "600", label: "Vừa" }, { value: "800", label: "Đậm" }, { value: "900", label: "Đen" }]} />
          </Field>
          {theme.bgStyle === "image" && (
            <Field label={`Độ phủ màu lên ảnh nền: ${ds.overlay}%`}>
              <input type="range" min={0} max={90} value={ds.overlay} onChange={(e) => setDesign({ overlay: +e.target.value })} className="mt-2 w-full" />
            </Field>
          )}
        </div>
        <div>
          <div className="mb-2 text-[13px] font-medium text-ink-2">Hiển thị trên trang</div>
          <div className="flex flex-wrap gap-2">
            {([["showLogo", "Logo"], ["showSub", "Mô tả"], ["showHashtag", "Hashtag"], ["showLinks", "Liên kết"], ["showFooter", "Footer"]] as const).map(([k, l]) => (
              <button key={k} type="button" onClick={() => setDesign({ [k]: !ds[k] })} className={cx("flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm transition", ds[k] ? "border-brand/40 bg-brand-50 text-ink" : "border-line text-ink-3")}>
                <span className={cx("grid size-4 place-items-center rounded-full text-[10px] text-white", ds[k] ? "bg-brand" : "bg-stone-300")}>{ds[k] ? "✓" : ""}</span>{l}
              </button>
            ))}
          </div>
        </div>
        <Field label="CSS tuỳ chỉnh (nâng cao)" hint={perms.premiumTemplates ? <>Dùng lớp <code>.goda-page</code>, <code>.tpl-{theme.template}</code>. Không hỗ trợ @import, script, url ngoài https.</> : "Cần gói có Giao diện cao cấp"}>
          <Textarea rows={4} disabled={!perms.premiumTemplates} value={ds.customCss} onChange={(e) => setDesign({ customCss: e.target.value })} placeholder={".goda-page h1 { letter-spacing: -0.03em; }\n.goda-page { background-attachment: fixed; }"} className="font-mono text-xs" />
        </Field>
      </section>

      <section className="space-y-4 rounded-2xl border border-line bg-white p-5 shadow-soft">
        <div>
          <h3 className="font-semibold">Gộp nhiều trải nghiệm trên một trang</h3>
          <p className="text-sm text-ink-3">Hiển thị cả thiệp mời và frame avatar (hoặc nhiều frame) trên cùng một link — khách chuyển qua lại bằng tab.</p>
        </div>
        <Field label="Tên tab của chiến dịch này">
          <Input value={theme.tabLabel} onChange={(e) => setTheme({ tabLabel: e.target.value })} placeholder={type === "invitation" ? "Thiệp mời" : "Frame avatar"} maxLength={30} />
        </Field>
        {others.length === 0 ? (
          <p className="rounded-xl bg-stone-50 p-3 text-sm text-ink-3">Tạo thêm một chiến dịch khác (VD: frame avatar cho cùng sự kiện) để gộp vào đây.</p>
        ) : (
          <div className="divide-y divide-line rounded-xl border border-line">
            {others.map((o) => {
              const comp = theme.companions.find((x) => x.campaignId === o.id);
              return (
                <div key={o.id} className="flex flex-wrap items-center gap-3 px-3 py-2.5">
                  <Switch checked={!!comp} disabled={!comp && theme.companions.length >= 4} onChange={(v) => setTheme({ companions: v ? [...theme.companions, { campaignId: o.id, label: o.type === "invitation" ? "Thiệp mời" : "Frame avatar" }] : theme.companions.filter((x) => x.campaignId !== o.id) })} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium">{o.title}</div>
                    <div className="text-xs text-ink-3">{o.type === "invitation" ? "Thiệp mời" : "Frame avatar"}{o.status !== "published" && " · chưa xuất bản (khách chưa thấy tab này)"}</div>
                  </div>
                  {comp && (
                    <Input className="h-9 w-40 text-sm" value={comp.label} maxLength={30} onChange={(e) => setTheme({ companions: theme.companions.map((x) => (x.campaignId === o.id ? { ...x, label: e.target.value } : x)) })} />
                  )}
                </div>
              );
            })}
          </div>
        )}
        <p className="text-xs text-ink-3">Giao diện (màu, logo, nội dung) dùng theo chiến dịch này; frame & ô nhập theo từng chiến dịch được gộp. Thống kê vẫn tính riêng từng chiến dịch.</p>
      </section>

      <section className="flex items-center justify-between rounded-2xl border border-line bg-white p-5 shadow-soft">
        <div>
          <div className="flex items-center gap-2 font-semibold">Hiển thị “Powered by GODA.Frame” {!perms.removeBranding && <Badge tone="warn"><Lock className="size-3" /> Business</Badge>}</div>
          <div className="text-sm text-ink-3">Gói Business có thể ẩn để white-label hoàn toàn</div>
        </div>
        <Switch checked={theme.showPoweredBy || !perms.removeBranding} disabled={!perms.removeBranding} onChange={(v) => setTheme({ showPoweredBy: v })} />
      </section>
    </div>
  );
}

/* ---------------- Share tab ---------------- */
function ShareTab({ c, setC, setConfig, setTheme, publicUrl, sharedDomains = [], setStatus }: { c: CampaignPublic; setC: React.Dispatch<React.SetStateAction<CampaignPublic>>; setConfig: (p: Partial<FrameConfig>) => void; setTheme: (p: Partial<Theme>) => void; publicUrl: string; sharedDomains?: string[]; setStatus: (s: "draft" | "published" | "archived") => void }) {
  const [ogTick, setOgTick] = useState(0);
  // the auto image reflects the saved campaign → refresh shortly after edits are autosaved
  useEffect(() => { const t = setTimeout(() => setOgTick(Date.now()), 1800); return () => clearTimeout(t); }, [c.theme, c.config]);
  const toast = useToast();
  const router = useRouter();
  const [qr, setQr] = useState("");
  const [slug, setSlug] = useState(c.slug);
  const [savingSlug, setSavingSlug] = useState(false);
  const [pickedDomain, setPickedDomain] = useState<string>("");
  const [urlStyle, setUrlStyle] = useState<"path" | "subdomain">("path");

  const cleanSharedDomains = sharedDomains.map((d) => d.trim()).filter(Boolean);
  const defaultOrigin = publicUrl.replace(/\/f\/[^/]+$/, "");
  const activeOrigin = pickedDomain
    ? urlStyle === "subdomain"
      ? `https://${c.slug}.${pickedDomain}`
      : `https://${pickedDomain}`
    : defaultOrigin;
  const activeUrl = pickedDomain
    ? urlStyle === "subdomain"
      ? `https://${c.slug}.${pickedDomain}`
      : `https://${pickedDomain}/f/${c.slug}`
    : publicUrl;

  useEffect(() => {
    QRCode.toDataURL(activeUrl + "?src=qr", { width: 720, margin: 2, color: { dark: "#0c0a09", light: "#ffffff" } }).then(setQr);
  }, [activeUrl]);

  const copy = async (t: string) => { await navigator.clipboard.writeText(t); toast("Đã sao chép"); };

  async function saveSlug() {
    setSavingSlug(true);
    try {
      const r = await api<{ slug: string }>(`/api/campaigns/${c.id}`, { method: "PATCH", json: { slug } });
      setC((x) => ({ ...x, slug: r.slug }));
      setSlug(r.slug);
      toast("Đã cập nhật link");
    } catch (e) {
      toast((e as Error).message, "bad");
    } finally {
      setSavingSlug(false);
    }
  }

  async function remove() {
    if (!confirm(`Xoá vĩnh viễn "${c.title}" và toàn bộ thống kê? Không thể hoàn tác.`)) return;
    await api(`/api/campaigns/${c.id}`, { method: "DELETE" });
    toast("Đã xoá chiến dịch");
    router.push("/dashboard");
    router.refresh();
  }

  const channels = [
    { k: "facebook", label: "Facebook" }, { k: "zalo", label: "Zalo" }, { k: "email", label: "Email" }, { k: "workplace", label: "Workplace" },
  ];

  return (
    <div className="space-y-5">
      <section className={cx("rounded-2xl border p-5 shadow-soft", c.status === "published" ? "border-green-200 bg-green-50/50" : "border-line bg-white")}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-semibold">{c.status === "published" ? "Trang đang mở cho mọi người 🎉" : "Trang chưa xuất bản"}</h3>
            <p className="text-sm text-ink-3">{c.status === "published" ? "Mọi thay đổi được cập nhật ngay cho khách." : "Chỉ bạn xem được bản xem trước."}</p>
          </div>
          {c.status === "published" ? (
            <Button variant="secondary" onClick={() => setStatus("draft")}>Tạm dừng</Button>
          ) : (
            <Button onClick={() => setStatus("published")}><Rocket className="size-4" /> Xuất bản ngay</Button>
          )}
        </div>
        {cleanSharedDomains.length > 0 && (
          <div className="mt-3 space-y-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs font-medium text-ink-3">Chọn tên miền chia sẻ:</span>
              <button
                type="button"
                onClick={() => { setPickedDomain(""); setUrlStyle("path"); }}
                className={cx(
                  "cursor-pointer rounded-full border px-2.5 py-1 text-xs font-medium transition",
                  pickedDomain === "" ? "border-ink bg-ink text-white" : "border-line bg-white text-ink-2 hover:text-ink",
                )}
              >
                Mặc định
              </button>
              {cleanSharedDomains.map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setPickedDomain(d)}
                  className={cx(
                    "cursor-pointer rounded-full border px-2.5 py-1 text-xs font-medium transition",
                    pickedDomain === d ? "border-brand bg-brand text-white" : "border-line bg-white text-ink-2 hover:text-ink",
                  )}
                >
                  {d}
                </button>
              ))}
            </div>
            {pickedDomain && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs font-medium text-ink-3">Kiểu đường dẫn:</span>
                <button
                  type="button"
                  onClick={() => setUrlStyle("path")}
                  className={cx(
                    "cursor-pointer rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition",
                    urlStyle === "path" ? "border-ink bg-ink text-white" : "border-line bg-white text-ink-2 hover:text-ink",
                  )}
                >
                  {pickedDomain}/f/{c.slug}
                </button>
                <button
                  type="button"
                  onClick={() => setUrlStyle("subdomain")}
                  className={cx(
                    "cursor-pointer rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition",
                    urlStyle === "subdomain" ? "border-brand bg-brand text-white" : "border-line bg-white text-ink-2 hover:text-ink",
                  )}
                >
                  {c.slug}.{pickedDomain}
                </button>
              </div>
            )}
          </div>
        )}
        <div className="mt-3 flex gap-2">
          <div className="flex h-11 min-w-0 flex-1 items-center rounded-xl border border-line bg-white px-3.5 font-mono text-sm"><span className="truncate">{activeUrl}</span></div>
          <Button variant="dark" className="h-11" onClick={() => copy(activeUrl)}><Copy className="size-4" /> Sao chép</Button>
        </div>
      </section>

      <section className="space-y-4 rounded-2xl border border-line bg-white p-5 shadow-soft">
        <div>
          <h3 className="font-semibold">Ảnh thumbnail khi chia sẻ link</h3>
          <p className="text-sm text-ink-3">Ảnh hiện khi gửi link qua Zalo, Facebook, Messenger, Teams… Mặc định ghép từ frame bạn tải lên.</p>
        </div>
        <Segmented className="w-full" value={c.theme.shareImage || "auto"} onChange={(v) => setTheme({ shareImage: v })}
          options={[{ value: "auto", label: "Frame + tiêu đề" }, { value: "frame", label: "Chỉ frame" }, { value: "cover", label: "Ảnh bìa" }, { value: "custom", label: "Ảnh riêng" }]} />
        {c.theme.shareImage === "custom" && <ImagePick label="Ảnh thumbnail riêng" value={c.theme.shareImageUrl || ""} onChange={(u) => setTheme({ shareImageUrl: u })} hint="Khuyến nghị 1200×630" />}
        {c.theme.shareImage === "cover" && !c.theme.coverUrl && <p className="text-xs text-amber-700">Chưa có ảnh bìa — tải ở tab Giao diện trang, mục Thương hiệu.</p>}
        <div className="overflow-hidden rounded-xl border border-line">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={
              c.theme.shareImage === "custom" && c.theme.shareImageUrl ? c.theme.shareImageUrl
              : c.theme.shareImage === "cover" && c.theme.coverUrl ? c.theme.coverUrl
              : c.theme.shareImage === "frame" ? c.config.frameUrl
              : `/api/og/${c.slug}?preview=${ogTick}`
            }
            alt="Thumbnail khi chia sẻ"
            className="aspect-[1200/630] w-full bg-stone-100 object-contain"
          />
          <div className="bg-stone-50 p-3">
            <div className="text-[11px] uppercase text-ink-3">{activeUrl.replace(/^https?:\/\//, "").split("/")[0]}</div>
            <div className="line-clamp-1 font-semibold">{c.theme.headline || c.title}</div>
            <div className="line-clamp-2 text-sm text-ink-3">{c.theme.subheadline}</div>
          </div>
        </div>
        {c.status === "draft" && <p className="text-xs text-ink-3">Ảnh tự tạo chỉ hiển thị khi chiến dịch đã xuất bản.</p>}
        <p className="text-xs text-ink-3">Zalo/Facebook lưu đệm ảnh cũ — nếu đã chia sẻ link trước đó, dùng <a className="underline" href="https://developers.facebook.com/tools/debug/" target="_blank">Facebook Sharing Debugger</a> để làm mới.</p>
      </section>

      <section className="space-y-4 overflow-hidden rounded-2xl border border-line bg-white p-4 shadow-soft">
        <div className="flex items-start gap-3.5">
          <div className="w-24 shrink-0">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {qr ? <img src={qr} alt="QR code" className="w-full rounded-xl border border-line" /> : <div className="shimmer aspect-square rounded-xl bg-stone-100" />}
            <a href={qr} download={`qr-${c.slug}.png`} className="mt-1.5 flex h-8 items-center justify-center gap-1 rounded-lg border border-line text-[11px] font-semibold hover:bg-stone-50"><Download className="size-3" /> Tải QR</a>
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="font-semibold">QR code & link theo kênh</h3>
            <p className="mt-1 text-xs text-ink-3">In QR lên standee, backdrop sự kiện. Dùng link theo kênh để biết khách đến từ đâu.</p>
          </div>
        </div>
        <div className="space-y-2 border-t border-line pt-3">
          {channels.map((ch) => (
            <div key={ch.k} className="flex min-w-0 items-center gap-2">
              <span className="w-20 shrink-0 text-xs font-medium text-ink-2">{ch.label}</span>
              <code className="min-w-0 flex-1 truncate rounded-lg bg-stone-100 px-2.5 py-1.5 text-[11px]">{activeUrl}?src={ch.k}</code>
              <button type="button" onClick={() => copy(`${activeUrl}?src=${ch.k}`)} className="shrink-0 rounded-lg p-1.5 hover:bg-black/5" title="Sao chép"><Copy className="size-3.5" /></button>
            </div>
          ))}
        </div>
      </section>

      <PublicReportToggle campaignId={c.id} slug={c.slug} initialEnabled={Boolean(c.config.publicStats)} showEmbed baseUrl={activeOrigin} />

      {/* Community Sharing Opt-in */}
      <section className="space-y-3 rounded-2xl border border-line bg-white p-4 shadow-soft">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 text-sm font-semibold text-ink">
              <Users className="size-4 text-brand" />
              <span>Chia sẻ lên Cộng đồng</span>
              {c.config.isCommunity && c.status === "published" && <Badge tone="ok">Đang hiển thị</Badge>}
            </div>
            <p className="mt-0.5 text-xs text-ink-3">
              Công khai mẫu frame/thiệp này trên trang chủ & bảng xếp hạng Cộng đồng (Trend, Top Tuần, Top Tháng) để mọi người cùng tạo ảnh và lan toả.
            </p>
          </div>
          <Switch
            checked={Boolean(c.config.isCommunity)}
            onChange={(v) => {
              setConfig({ isCommunity: v });
              toast(v ? "Đã bật chia sẻ lên Cộng đồng!" : "Đã tắt hiển thị trên Cộng đồng");
            }}
          />
        </div>
        {c.config.isCommunity && (
          <div className="space-y-2.5 border-t border-line pt-3">
            <Field label="Chủ đề hiển thị trên Cộng đồng">
              <Select
                value={c.config.communityCategory || (c.type === "invitation" ? "thiep-moi" : "su-kien")}
                onChange={(e) => setConfig({ communityCategory: e.target.value as CommunityCategory })}
              >
                {COMMUNITY_CATEGORIES.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.label}
                  </option>
                ))}
              </Select>
            </Field>
            {c.status !== "published" ? (
              <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800">
                Chiến dịch đang ở trạng thái <b>Chưa xuất bản</b>. Bấm <b>Xuất bản ngay</b> ở trên để hiển thị công khai trên Cộng đồng.
              </p>
            ) : (
              <Link href="/community" target="_blank" className="inline-flex items-center gap-1 text-xs font-semibold text-brand hover:underline">
                Xem trên trang Cộng đồng & Bảng xếp hạng ↗
              </Link>
            )}
          </div>
        )}
      </section>

      <section className="grid gap-3 sm:grid-cols-2">
        <Link href="/dashboard/integrations" className="rounded-2xl border border-line bg-white p-5 shadow-soft transition hover:border-brand/40">
          <div className="font-semibold">Nhúng vào website →</div>
          <p className="mt-1 text-sm text-ink-3">Mã nút/popup hoặc khung nhúng cho landing page, WordPress, Ladipage…</p>
        </Link>
        <Link href="/dashboard/domains" className="rounded-2xl border border-line bg-white p-5 shadow-soft transition hover:border-brand/40">
          <div className="font-semibold">Tên miền riêng →</div>
          <p className="mt-1 text-sm text-ink-3">Chạy trang này trên frame.congty.vn thay cho link GODA.</p>
        </Link>
      </section>

      <section className="rounded-2xl border border-line bg-white p-5 shadow-soft">
        <h3 className="font-semibold">Tuỳ chỉnh đường link</h3>
        <div className="mt-3 flex gap-2">
          <div className="flex h-11 min-w-0 flex-1 items-center rounded-xl border border-line bg-white pl-3.5 text-sm focus-within:border-brand">
            <span className="shrink-0 text-ink-3">/f/</span>
            <input value={slug} onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-"))} className="h-full min-w-0 flex-1 bg-transparent px-1 outline-none" />
          </div>
          <Button variant="secondary" className="h-11" disabled={slug === c.slug || slug.length < 3} loading={savingSlug} onClick={saveSlug}>Lưu</Button>
        </div>
        <p className="mt-2 text-xs text-amber-700">Lưu ý: đổi link sau khi đã gửi sẽ khiến link cũ không truy cập được.</p>
      </section>

      <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-red-100 bg-white p-5 shadow-soft">
        <div>
          <h3 className="font-semibold">Vùng nguy hiểm</h3>
          <p className="text-sm text-ink-3">Lưu trữ để đóng trang nhưng giữ thống kê. Xoá sẽ mất toàn bộ dữ liệu.</p>
        </div>
        <div className="flex gap-2">
          {c.status !== "archived" && <Button variant="secondary" onClick={() => setStatus("archived")}><Archive className="size-4" /> Lưu trữ</Button>}
          <Button variant="danger" onClick={remove}><Trash2 className="size-4" /> Xoá</Button>
        </div>
      </section>
    </div>
  );
}
