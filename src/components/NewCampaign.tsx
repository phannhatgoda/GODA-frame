"use client";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { ArrowRight, Check, ChevronDown, LayoutGrid, Loader2, Lock, Mail, Palette, Sparkles, Upload, UserRoundCheck, Wand2, X } from "lucide-react";
import { api, Button, cx, Field, Input, Textarea, useToast } from "./ui";
import { VoiceMic } from "./VoiceMic";
import { AiFrameDesigner, type GeneratedFramePayload } from "./editor/AiFrameDesigner";
import { COMMUNITY_CATEGORIES, TEMPLATES, type BgStyle, type FontId, type PhotoSlot, type TemplateId } from "@/lib/types";
import type { CommunityStarter } from "@/lib/communityStarters";
import { TemplateThumb } from "./TemplateThumb";

interface AiSuggestion {
  title: string;
  type: "avatar" | "invitation";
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
}

const AI_PRESETS = [
  "Year End Party 2026 chủ đề Bứt Phá, phong cách lễ hội đỏ vàng sang trọng cho 300 nhân viên",
  "Kick-off Q1 công ty công nghệ, tông xanh dương hiện đại, năng động",
  "Thiệp mời Gala Tri Ân khách hàng VIP, nền tối sang trọng",
  "Chiến dịch tuyển dụng Thực tập sinh Tài năng 2026, phong cách trẻ trung",
];

export function NewCampaign({
  canInvite,
  premium,
  canAiCreator = false,
  starters = [],
  initialStarterId,
}: {
  canInvite: boolean;
  premium: boolean;
  canAiCreator?: boolean;
  starters?: CommunityStarter[];
  initialStarterId?: string;
}) {
  const router = useRouter();
  const toast = useToast();
  const uploadRef = useRef<HTMLInputElement>(null);

  const initialStarter = initialStarterId ? starters.find((s) => s.id === initialStarterId) : undefined;
  const [type, setType] = useState<"avatar" | "invitation">(
    initialStarter && (initialStarter.type === "avatar" || canInvite) ? initialStarter.type : "avatar",
  );
  const [pickedStarter, setPickedStarter] = useState<CommunityStarter | null>(initialStarter ?? null);
  const [catFilter, setCatFilter] = useState<string>("all");
  const [customUpload, setCustomUpload] = useState<{ url: string; width: number; height: number; name: string } | null>(null);
  const [uploading, setUploading] = useState(false);

  const [template, setTemplate] = useState<TemplateId>(
    initialStarter ? (TEMPLATES[initialStarter.template]?.premium && !premium ? "aura" : initialStarter.template) : "aura",
  );
  const [title, setTitle] = useState(initialStarter?.title || "");
  const [userEditedTitle, setUserEditedTitle] = useState(Boolean(initialStarter?.title));
  const [showLandingStyles, setShowLandingStyles] = useState(false);
  const [loading, setLoading] = useState(false);

  // v2 AI quick-setup state (only visible when perms.aiCreator is enabled)
  const [aiPrompt, setAiPrompt] = useState("");
  const [aiBusy, setAiBusy] = useState(false);
  const [aiDraft, setAiDraft] = useState<AiSuggestion | null>(null);
  const [designerOpen, setDesignerOpen] = useState(false);
  const [designedFrame, setDesignedFrame] = useState<GeneratedFramePayload | null>(null);

  const matchingStarters = starters.filter((s) => {
    if (s.visible === false) return false;
    if (s.type !== type) return false;
    if (catFilter !== "all" && s.category !== catFilter) return false;
    return true;
  });

  function selectType(nextType: "avatar" | "invitation") {
    setType(nextType);
    setCatFilter("all");
    if (pickedStarter && pickedStarter.type !== nextType) {
      setPickedStarter(null);
    }
    setTemplate(nextType === "invitation" && premium ? "paper" : "aura");
  }

  function selectStarter(st: CommunityStarter) {
    setPickedStarter(st);
    setCustomUpload(null);
    setDesignedFrame(null);
    const safeTpl = TEMPLATES[st.template]?.premium && !premium ? "aura" : st.template;
    setTemplate(safeTpl);
    if (!userEditedTitle || !title.trim()) {
      setTitle(st.title);
    }
  }

  async function handleFileUpload(file?: File) {
    if (!file) return;
    setUploading(true);
    try {
      // Measure & optimize large Canva/Photoshop files on-device (preserves alpha transparency)
      const objUrl = URL.createObjectURL(file);
      let dims = { width: 1080, height: 1080 };
      let uploadBlob: Blob = file;
      let uploadName = file.name;
      try {
        const img = await new Promise<HTMLImageElement>((resolve, reject) => {
          const el = new Image();
          el.onload = () => resolve(el);
          el.onerror = () => reject(new Error("Không đọc được file ảnh này"));
          el.src = objUrl;
        });
        const natW = img.naturalWidth || 1080;
        const natH = img.naturalHeight || 1080;
        const maxSide = 2048;
        const scale = Math.min(1, maxSide / Math.max(natW, natH));
        const outW = Math.round(natW * scale);
        const outH = Math.round(natH * scale);
        dims = { width: outW, height: outH };

        // Compress to crisp alpha-preserving WebP whenever file > 900KB or oversized (>2048px)
        if (file.size > 900 * 1024 || scale < 1) {
          const cv = document.createElement("canvas");
          cv.width = outW;
          cv.height = outH;
          const ctx = cv.getContext("2d");
          if (ctx) {
            ctx.drawImage(img, 0, 0, outW, outH);
            const webp = await new Promise<Blob | null>((r) => cv.toBlob(r, "image/webp", 0.92));
            if (webp && (webp.size < file.size || file.size > 3.8 * 1024 * 1024)) {
              uploadBlob = webp;
              uploadName = file.name.replace(/\.[^.]+$/, "") + ".webp";
            }
          }
        }
      } finally {
        URL.revokeObjectURL(objUrl);
      }

      if (uploadBlob.size > 4 * 1024 * 1024) {
        throw new Error("File sau khi nén vẫn vượt quá 4MB. Vui lòng xuất ảnh nhỏ hơn 2048px.");
      }

      const fd = new FormData();
      fd.append("file", uploadBlob, uploadName);
      const ctrl = new AbortController();
      const timer = window.setTimeout(() => ctrl.abort(), 30_000);
      let res: { url: string };
      try {
        res = await api<{ url: string }>("/api/upload", { method: "POST", body: fd, signal: ctrl.signal });
      } catch (err) {
        if ((err as Error).name === "AbortError") {
          throw new Error("Tải lên quá thời gian (30 giây). Vui lòng kiểm tra mạng và thử lại.");
        }
        throw err;
      } finally {
        window.clearTimeout(timer);
      }

      setCustomUpload({ url: res.url, width: dims.width, height: dims.height, name: file.name });
      setPickedStarter(null);
      setDesignedFrame(null);
      if (!userEditedTitle || !title.trim()) {
        const cleanName = file.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ").trim();
        if (cleanName.length >= 2) setTitle(cleanName.slice(0, 80));
      }
      toast("Đã tải file thiết kế của bạn lên!");
    } catch (e) {
      toast((e as Error).message, "bad");
    } finally {
      setUploading(false);
    }
  }

  async function runAiArchitect(override?: string) {
    const p = (override ?? aiPrompt).trim();
    if (p.length < 3) return;
    setAiBusy(true);
    if (override) setAiPrompt(override);
    try {
      const res = await api<{ result: AiSuggestion }>("/api/ai/campaign", {
        method: "POST",
        json: { prompt: p, mode: "create" },
      });
      const r = res.result;
      setAiDraft(r);
      setTitle(r.title);
      setUserEditedTitle(true);
      setType(canInvite ? r.type : "avatar");
      setTemplate(TEMPLATES[r.template]?.premium && !premium ? "aura" : r.template);
      toast("AI đã điền sẵn giao diện, bảng màu và nội dung!");
    } catch (e) {
      toast((e as Error).message, "bad");
    } finally {
      setAiBusy(false);
    }
  }

  async function create() {
    setLoading(true);
    try {
      const starterPatch = pickedStarter
        ? {
            primary: pickedStarter.primary,
            secondary: pickedStarter.secondary,
            background: pickedStarter.background,
            text: pickedStarter.text,
            headline: title.trim() || pickedStarter.title,
            hashtag: pickedStarter.hashtag,
          }
        : undefined;
      const themePatch = aiDraft
        ? {
            primary: aiDraft.primary,
            secondary: aiDraft.secondary,
            background: aiDraft.background,
            text: aiDraft.text,
            font: aiDraft.font,
            bgStyle: aiDraft.bgStyle,
            headline: aiDraft.headline,
            subheadline: aiDraft.subheadline,
            ctaText: aiDraft.ctaText,
            hashtag: aiDraft.hashtag,
            caption: aiDraft.caption,
          }
        : starterPatch;

      let customSlot: PhotoSlot | undefined;
      if (customUpload) {
        const side = Math.round(Math.min(customUpload.width, customUpload.height) * 0.68);
        customSlot = {
          enabled: type === "avatar",
          x: Math.round((customUpload.width - side) / 2),
          y: Math.round((customUpload.height - side) / 2),
          w: side,
          h: side,
          shape: "circle",
          layer: "below",
        };
      }

      const r = await api<{ id: string }>("/api/campaigns", {
        method: "POST",
        json: {
          type,
          title,
          template,
          themePatch: designedFrame?.palette.primary
            ? { ...(themePatch ?? {}), ...designedFrame.palette }
            : themePatch,
          frameUrl: designedFrame?.url ?? customUpload?.url ?? pickedStarter?.frameUrl,
          frameWidth: designedFrame?.width ?? customUpload?.width ?? pickedStarter?.width,
          frameHeight: designedFrame?.height ?? customUpload?.height ?? pickedStarter?.height,
          photoSlot: designedFrame?.photo ?? customSlot ?? pickedStarter?.photoSlot,
          defaultTexts: pickedStarter?.defaultTexts,
        },
      });
      router.push(`/dashboard/c/${r.id}`);
    } catch (e) {
      toast((e as Error).message, "bad");
      setLoading(false);
    }
  }

  const previewUrl = designedFrame?.url ?? customUpload?.url ?? pickedStarter?.frameUrl;
  const previewTitle = designedFrame
    ? "Khung vẽ bằng AI"
    : customUpload
      ? `File của bạn (${customUpload.width}×${customUpload.height})`
      : pickedStarter
        ? pickedStarter.title
        : "Mẫu mặc định (tải ảnh sau trong Studio)";

  return (
    <div className="space-y-6">
      {/* v2 AI Quick Architect (gated by aiCreator plan feature) */}
      {canAiCreator && (
        <section className="relative overflow-hidden rounded-[22px] border border-line bg-white p-6 shadow-soft">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-medium text-brand ring-1 ring-inset ring-brand/20">
                <Sparkles className="size-3.5" /> Trợ lý AI v2 · Tạo tự động
              </div>
              <h2 className="mt-2.5 text-lg font-semibold tracking-[-0.015em] text-ink">
                Gõ lệnh hoặc nói bằng giọng nói — AI tự dựng trọn bộ chiến dịch & khung ảnh
              </h2>
              <p className="mt-1 text-sm text-ink-3">
                Tự động chọn loại khung, giao diện mẫu, bảng màu, tiêu đề, lời dẫn, hashtag và caption mẫu cho khách.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <VoiceMic label="Nói lệnh" value={aiPrompt} onValueChange={setAiPrompt} />
              <Button variant="secondary" size="sm" onClick={() => setDesignerOpen(true)}>
                <LayoutGrid className="size-3.5 text-brand" /> Thiết kế khung AI & Kho mẫu
              </Button>
            </div>
          </div>

          <div className="mt-4 flex flex-col gap-3 sm:flex-row">
            <Textarea
              rows={2}
              value={aiPrompt}
              onChange={(e) => setAiPrompt(e.target.value)}
              placeholder="Ví dụ: Year End Party 2026 chủ đề Bứt Phá, màu đỏ vàng sang trọng cho 300 nhân viên..."
              className="flex-1 text-sm"
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  runAiArchitect();
                }
              }}
            />
            <Button
              type="button"
              onClick={() => runAiArchitect()}
              loading={aiBusy}
              disabled={aiPrompt.trim().length < 3}
              className="h-auto shrink-0 px-5 py-3 sm:self-stretch"
            >
              <Wand2 className="size-4" /> AI thiết kế ngay
            </Button>
          </div>

          <div className="mt-3 flex flex-wrap gap-1.5">
            {AI_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => runAiArchitect(preset)}
                disabled={aiBusy}
                className="cursor-pointer rounded-full border border-line bg-canvas px-3 py-1 text-xs text-ink-2 transition hover:border-brand/40 hover:bg-brand-50/50 hover:text-ink disabled:opacity-50"
              >
                {preset.slice(0, 56)}…
              </button>
            ))}
          </div>
        </section>
      )}

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="min-w-0 space-y-6">
          {/* STEP 1: Type */}
          <section className="rounded-2xl border border-line bg-white p-5 shadow-soft sm:p-6">
            <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-ink">1. Bạn muốn tạo gì?</h2>
            <div className="mt-3.5 grid gap-3 sm:grid-cols-2">
              {[
                { v: "avatar" as const, icon: UserRoundCheck, t: "Frame avatar", d: "Khách tải ảnh chân dung, AI tự căn mặt vào khung, tải về đổi avatar." },
                { v: "invitation" as const, icon: Mail, t: "Thiệp mời", d: "Khách nhập tên (hoặc ảnh), nhận thiệp mời cá nhân hoá sang trọng." },
              ].map((o) => {
                const locked = o.v === "invitation" && !canInvite;
                return (
                  <button
                    key={o.v}
                    type="button"
                    disabled={locked}
                    onClick={() => selectType(o.v)}
                    className={cx(
                      "relative cursor-pointer rounded-2xl border p-4 text-left transition disabled:cursor-not-allowed disabled:opacity-50",
                      type === o.v
                        ? "border-brand bg-brand-50/45 ring-1 ring-brand/25"
                        : "border-line bg-canvas/50 hover:border-ink-3/40 hover:bg-white",
                    )}
                  >
                    <div className="flex items-center gap-3">
                      <span className={cx("grid size-10 shrink-0 place-items-center rounded-xl border transition", type === o.v ? "border-brand/25 bg-white text-brand" : "border-line bg-white text-ink-3")}>
                        <o.icon className="size-5" />
                      </span>
                      <div className="min-w-0">
                        <div className="font-semibold text-ink">{o.t}</div>
                        <div className="mt-0.5 text-xs leading-snug text-ink-3">{o.d}</div>
                      </div>
                    </div>
                    {locked && <Lock className="absolute right-3.5 top-3.5 size-4 text-ink-3" />}
                  </button>
                );
              })}
            </div>
          </section>

          {/* STEP 2: Pick a real design template OR upload your own PNG/JPG */}
          <section className="rounded-2xl border border-line bg-white p-5 shadow-soft sm:p-6">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-ink">
                  2. Chọn mẫu thiết kế {type === "invitation" ? "Thiệp mời" : "Frame Avatar"} hoặc tải file của bạn
                </h2>
                <p className="mt-0.5 text-xs text-ink-3">
                  Mỗi mẫu đã có sẵn đồ hoạ + chữ mẫu để bạn đổi thành tên & logo doanh nghiệp trong 10 giây.
                </p>
              </div>
            </div>

            {/* Category filter pills */}
            <div className="mt-3.5 flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setCatFilter("all")}
                className={cx(
                  "cursor-pointer rounded-full px-3 py-1 text-xs font-medium transition",
                  catFilter === "all" ? "bg-ink text-white" : "bg-canvas text-ink-2 hover:bg-surface-2 hover:text-ink",
                )}
              >
                Tất cả
              </button>
              {COMMUNITY_CATEGORIES.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setCatFilter(c.id)}
                  className={cx(
                    "cursor-pointer rounded-full px-3 py-1 text-xs font-medium transition",
                    catFilter === c.id ? "bg-brand text-white" : "bg-canvas text-ink-2 hover:bg-surface-2 hover:text-ink",
                  )}
                >
                  {c.label}
                </button>
              ))}
            </div>

            <input
              ref={uploadRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={(e) => {
                handleFileUpload(e.target.files?.[0]);
                e.target.value = "";
              }}
            />

            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
              {/* Direct Upload Card */}
              <button
                type="button"
                onClick={() => uploadRef.current?.click()}
                className={cx(
                  "group flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed p-3 text-center transition",
                  customUpload
                    ? "border-brand bg-brand-50/35 ring-1 ring-brand/25"
                    : "border-line bg-canvas/60 hover:border-brand/60 hover:bg-brand-50/20",
                )}
              >
                {customUpload ? (
                  <div className="checker relative aspect-square w-full overflow-hidden rounded-xl border border-line bg-white p-1.5">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={customUpload.url} alt="" className="size-full object-contain" />
                    <span className="absolute right-1.5 top-1.5 grid size-6 place-items-center rounded-full bg-brand text-white shadow">
                      <Check className="size-3.5" />
                    </span>
                  </div>
                ) : (
                  <div className="flex aspect-square w-full flex-col items-center justify-center rounded-xl bg-white/80 p-3">
                    <span className="grid size-11 place-items-center rounded-2xl bg-brand-50 text-brand transition group-hover:scale-105">
                      {uploading ? <Loader2 className="size-5 animate-spin" /> : <Upload className="size-5" />}
                    </span>
                    <span className="mt-2.5 text-xs font-semibold text-ink">
                      {uploading ? "Đang tải lên…" : "Tải file của bạn"}
                    </span>
                    <span className="mt-0.5 text-[11px] text-ink-3">PNG / JPG từ Canva, PS</span>
                  </div>
                )}
                <div className="mt-2 w-full truncate text-xs font-semibold text-brand">
                  {customUpload ? "Đổi file thiết kế khác" : "+ Tự tải file lên"}
                </div>
              </button>

              {/* Real Graphic-Design Templates */}
              {matchingStarters.map((st) => {
                const active = pickedStarter?.id === st.id && !customUpload;
                return (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => selectStarter(st)}
                    className={cx(
                      "group relative flex cursor-pointer flex-col overflow-hidden rounded-2xl border p-2 text-left transition",
                      active
                        ? "border-brand bg-brand-50/35 ring-1 ring-brand/30"
                        : "border-line-subtle bg-canvas/40 hover:border-brand/40 hover:bg-white",
                    )}
                  >
                    <div className="checker relative aspect-square w-full overflow-hidden rounded-xl border border-line/60 bg-white p-1.5">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={st.frameUrl}
                        alt={st.title}
                        loading="lazy"
                        className="size-full object-contain transition duration-300 group-hover:scale-[1.04]"
                      />
                      <span className="absolute left-1.5 top-1.5 rounded-full bg-white/90 px-2 py-0.5 text-[10px] font-semibold text-brand shadow-sm backdrop-blur-sm">
                        {st.badge}
                      </span>
                      {active && (
                        <span className="absolute right-1.5 top-1.5 grid size-6 place-items-center rounded-full bg-brand text-white shadow">
                          <Check className="size-3.5" />
                        </span>
                      )}
                    </div>
                    <div className="mt-2 line-clamp-2 px-0.5 text-xs font-semibold leading-snug text-ink group-hover:text-brand">
                      {st.title}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        </div>

        {/* STEP 3: Sticky Right Summary & Name */}
        <aside className="h-fit space-y-4 rounded-2xl border border-line bg-white p-5 shadow-soft lg:sticky lg:top-8">
          <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-ink">3. Đặt tên & mở Studio</h2>

          {/* Selected Design Preview */}
          <div className="flex items-center gap-3 rounded-xl border border-line bg-canvas/60 p-2.5">
            <div className="checker grid size-14 shrink-0 place-items-center overflow-hidden rounded-lg border border-line bg-white p-1">
              {previewUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={previewUrl} alt="" className="size-full object-contain" />
              ) : (
                <Palette className="size-5 text-ink-3" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-[11px] font-medium text-brand">
                {type === "invitation" ? "Thiệp mời" : "Frame Avatar"} · {TEMPLATES[template].name}
              </div>
              <div className="line-clamp-2 text-xs font-semibold text-ink">{previewTitle}</div>
            </div>
            {(pickedStarter || customUpload) && (
              <button
                type="button"
                onClick={() => {
                  setPickedStarter(null);
                  setCustomUpload(null);
                }}
                className="rounded-lg p-1 text-ink-3 hover:bg-black/5 hover:text-ink"
                title="Bỏ chọn mẫu"
              >
                <X className="size-3.5" />
              </button>
            )}
          </div>

          <Field label="Tên chiến dịch" hint="VD: Year End Party 2026, Chúc Mừng Năm Mới 2027…">
            <Input
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                setUserEditedTitle(true);
              }}
              placeholder="Year End Party 2026"
              onKeyDown={(e) => e.key === "Enter" && title.trim().length >= 2 && create()}
            />
          </Field>

          {/* Optional Collapsible Landing Style Picker */}
          <div className="rounded-xl border border-line bg-canvas/50">
            <button
              type="button"
              onClick={() => setShowLandingStyles((v) => !v)}
              className="flex w-full cursor-pointer items-center justify-between gap-2 px-3 py-2.5 text-left text-xs font-medium text-ink-2 hover:text-ink"
            >
              <span className="flex items-center gap-1.5">
                <Palette className="size-3.5 text-brand" />
                <span>Phong cách trang: <b className="text-ink">{TEMPLATES[template].name}</b></span>
              </span>
              <ChevronDown className={cx("size-4 transition", showLandingStyles && "rotate-180")} />
            </button>
            {showLandingStyles && (
              <div className="grid grid-cols-3 gap-2 border-t border-line p-2.5">
                {(Object.keys(TEMPLATES) as TemplateId[]).map((id) => {
                  const t = TEMPLATES[id];
                  const locked = t.premium && !premium;
                  return (
                    <button
                      key={id}
                      type="button"
                      disabled={locked}
                      onClick={() => setTemplate(id)}
                      className={cx(
                        "cursor-pointer rounded-xl border p-1 text-left transition disabled:cursor-not-allowed disabled:opacity-50",
                        template === id ? "border-brand bg-white ring-1 ring-brand/30" : "border-transparent hover:border-line",
                      )}
                    >
                      <TemplateThumb id={id} />
                      <div className="mt-1 flex items-center justify-between px-0.5 text-[11px] font-semibold text-ink">
                        <span className="truncate">{t.name}</span>
                        {locked && <Lock className="size-2.5 shrink-0 text-ink-3" />}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <Button className="w-full" size="lg" disabled={title.trim().length < 2} loading={loading} onClick={create}>
            Tạo & mở Studio thiết kế <ArrowRight className="size-4" />
          </Button>
          <p className="text-center text-[11px] text-ink-3">
            Vào Studio bạn có thể sửa chữ, thêm logo, đổi màu và xuất bản ngay lập tức.
          </p>
        </aside>
      </div>

      {canAiCreator && (
        <AiFrameDesigner
          open={designerOpen}
          defaultType={type}
          campaignTitle={title || "Sự kiện doanh nghiệp 2026"}
          initialPrompt={aiPrompt}
          onClose={() => setDesignerOpen(false)}
          onApply={(payload) => {
            setDesignedFrame(payload);
            setPickedStarter(null);
            setCustomUpload(null);
            if (!title.trim()) setTitle("Chiến dịch thiết kế AI");
          }}
        />
      )}
    </div>
  );
}
