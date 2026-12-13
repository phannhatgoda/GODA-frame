"use client";
import { useEffect, useRef, useState } from "react";
import { Check, LayoutGrid, Sparkles, Wand2, X } from "lucide-react";
import { api, Button, cx, Field, Input, Segmented, Switch, Textarea, useToast } from "../ui";
import { VoiceMic } from "../VoiceMic";
import {
  drawDesignToCanvas,
  exportDesignToPng,
  FRAME_TEMPLATES,
  type FrameTemplatePreset,
} from "@/lib/client/frameGenerator";
import type { FrameDesignSpec } from "@/app/api/ai/design-frame/route";
import type { PhotoSlot, TextField } from "@/lib/types";

const PROMPT_CHIPS: { label: string; prompt: string; type: "avatar" | "invitation" }[] = [
  {
    label: "Year End Party đỏ vàng",
    prompt: "Khung avatar Year End Party 2026 chủ đề Bứt Phá, màu đỏ son và vàng kim sang trọng",
    type: "avatar",
  },
  {
    label: "Kick-off Q1 công nghệ",
    prompt: "Khung avatar Kick-off Q1 công ty công nghệ, ô bo góc, tông xanh dương hiện đại",
    type: "avatar",
  },
  {
    label: "Kỷ niệm thành lập",
    prompt: "Khung avatar kỷ niệm 10 năm thành lập công ty, viền vàng đồng sang trọng trên nền tối",
    type: "avatar",
  },
  {
    label: "Tuyển dụng xanh ngọc",
    prompt: "Khung avatar chiến dịch tuyển dụng 2026, màu xanh lá ngọc tươi mới, năng động",
    type: "avatar",
  },
  {
    label: "Thiệp Gala VIP nền tối",
    prompt: "Thiệp mời Gala Tri Ân khách hàng VIP, nền tối viền vàng đồng sang trọng, có ô ảnh tròn",
    type: "invitation",
  },
  {
    label: "Thiệp Workshop hiện đại",
    prompt: "Thiệp mời Workshop AI Thực Chiến 2026, tông xanh dương hiện đại, có ô ảnh bo góc",
    type: "invitation",
  },
];

function MiniCanvasThumb({ spec }: { spec: FrameDesignSpec }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (ref.current) drawDesignToCanvas(ref.current, spec, false);
  }, [spec]);
  return (
    <canvas
      ref={ref}
      className={cx(
        "checker mx-auto w-full rounded-lg border border-line-subtle object-contain",
        spec.type === "invitation" ? "aspect-[4/5]" : "aspect-square",
      )}
    />
  );
}

export interface GeneratedFramePayload {
  url: string;
  width: number;
  height: number;
  photo: PhotoSlot;
  texts: TextField[];
  palette: { primary: string; secondary: string; background: string; text: string };
}

export function AiFrameDesigner({
  open,
  defaultType,
  campaignTitle,
  onClose,
  onApply,
}: {
  open: boolean;
  defaultType: "avatar" | "invitation";
  campaignTitle: string;
  onClose: () => void;
  onApply: (payload: GeneratedFramePayload) => void;
}) {
  const toast = useToast();
  const [tab, setTab] = useState<"ai" | "gallery">("ai");
  const [filter, setFilter] = useState<"all" | "avatar" | "invitation">("all");
  const [prompt, setPrompt] = useState("");
  const [aiBusy, setAiBusy] = useState(false);
  const [applying, setApplying] = useState(false);
  const [syncTheme, setSyncTheme] = useState(true);

  const initialPreset: FrameTemplatePreset =
    FRAME_TEMPLATES.find((t) => t.spec.type === defaultType) ?? FRAME_TEMPLATES[0];

  const [spec, setSpec] = useState<FrameDesignSpec>(() => ({
    ...initialPreset.spec,
    title: campaignTitle ? campaignTitle.slice(0, 38).toUpperCase() : initialPreset.spec.title,
  }));

  const previewRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  useEffect(() => {
    if (!open || !previewRef.current) return;
    drawDesignToCanvas(previewRef.current, spec, false);
  }, [open, spec]);

  if (!open) return null;

  async function generateByAi(overridePrompt?: string, overrideType?: "avatar" | "invitation") {
    const p = (overridePrompt ?? prompt).trim();
    if (p.length < 3) return;
    const targetType = overrideType ?? spec.type;
    if (overridePrompt) setPrompt(overridePrompt);
    setAiBusy(true);
    try {
      const res = await api<{ spec: FrameDesignSpec }>("/api/ai/design-frame", {
        method: "POST",
        json: { prompt: p, type: targetType },
      });
      setSpec(res.spec);
      toast(res.spec.summary || "AI đã tạo mẫu thiết kế mới!");
    } catch (e) {
      toast((e as Error).message, "bad");
    } finally {
      setAiBusy(false);
    }
  }

  async function applyDesign() {
    setApplying(true);
    try {
      const { blob, width, height, photo, texts } = await exportDesignToPng(spec);
      const fd = new FormData();
      fd.append("file", blob, `ai-frame-${Date.now()}.png`);
      const { url } = await api<{ url: string }>("/api/upload", { method: "POST", body: fd });
      onApply({
        url,
        width,
        height,
        photo,
        texts,
        palette: syncTheme
          ? { primary: spec.primary, secondary: spec.secondary, background: spec.bgColor, text: spec.textColor }
          : { primary: "", secondary: "", background: "", text: "" },
      });
      toast("Đã áp dụng khung thiết kế AI với vùng ảnh trong suốt!");
      onClose();
    } catch (e) {
      toast((e as Error).message, "bad");
    } finally {
      setApplying(false);
    }
  }

  const filteredTemplates = FRAME_TEMPLATES.filter((t) => filter === "all" || t.spec.type === filter);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/55 p-3 backdrop-blur-sm sm:p-6">
      <div className="flex max-h-[92dvh] w-full max-w-5xl flex-col overflow-hidden rounded-[24px] border border-line bg-canvas shadow-lift animate-pop">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-line bg-white px-5 py-4">
          <div className="flex items-center gap-2.5">
            <span className="grid size-9 place-items-center rounded-xl bg-brand-50 text-brand">
              <Sparkles className="size-4" />
            </span>
            <div>
              <h2 className="text-base font-bold tracking-[-0.015em] text-ink">Thiết kế khung & thiệp bằng AI</h2>
              <p className="text-xs text-ink-3">Tự động tạo file PNG độ phân giải cao kèm ô ảnh trong suốt sẵn sàng dùng ngay.</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-xl p-2 text-ink-3 transition hover:bg-surface-2 hover:text-ink"
            aria-label="Đóng"
          >
            <X className="size-5" />
          </button>
        </div>

        {/* Body */}
        <div className="grid min-h-0 flex-1 overflow-y-auto lg:grid-cols-[1.15fr_0.85fr]">
          {/* Left: AI prompt or Template Gallery + Fine-tuning */}
          <div className="space-y-5 border-b border-line bg-white p-5 lg:overflow-y-auto lg:border-b-0 lg:border-r">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Segmented
                value={tab}
                onChange={setTab}
                options={[
                  { value: "ai", label: <span className="inline-flex items-center gap-1.5"><Wand2 className="size-3.5" /> Thiết kế bằng AI</span> },
                  { value: "gallery", label: <span className="inline-flex items-center gap-1.5"><LayoutGrid className="size-3.5" /> Kho mẫu sẵn ({FRAME_TEMPLATES.length})</span> },
                ]}
              />
              <Segmented
                value={spec.type}
                onChange={(v) => {
                  const preset = FRAME_TEMPLATES.find((t) => t.spec.type === v);
                  if (preset) setSpec((s) => ({ ...preset.spec, title: s.title, badge: s.badge }));
                }}
                options={[
                  { value: "avatar", label: "Avatar 1:1" },
                  { value: "invitation", label: "Thiệp 4:5" },
                ]}
              />
            </div>

            {tab === "ai" ? (
              <div className="space-y-3 rounded-2xl border border-line bg-canvas p-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-xs font-semibold text-ink">Gõ lệnh hoặc nói bằng giọng nói để AI vẽ khung / thiệp</div>
                  <VoiceMic label="Nói lệnh" onText={(chunk) => setPrompt((v) => (v ? `${v} ${chunk}` : chunk))} />
                </div>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <Textarea
                    rows={2}
                    value={prompt}
                    onChange={(e) => setPrompt(e.target.value)}
                    placeholder="VD: Khung avatar Year End Party 2026 màu đỏ vàng sang trọng, ô tròn, tiêu đề Bứt Phá..."
                    className="flex-1 text-sm"
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.shiftKey) {
                        e.preventDefault();
                        generateByAi();
                      }
                    }}
                  />
                  <Button
                    type="button"
                    onClick={() => generateByAi()}
                    loading={aiBusy}
                    disabled={prompt.trim().length < 3}
                    className="h-auto shrink-0 px-4 py-2.5 sm:self-stretch"
                  >
                    <Wand2 className="size-4" /> AI thiết kế
                  </Button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {PROMPT_CHIPS.map((chip) => (
                    <button
                      key={chip.label}
                      type="button"
                      disabled={aiBusy}
                      onClick={() => generateByAi(chip.prompt, chip.type)}
                      className="cursor-pointer rounded-full border border-line bg-white px-2.5 py-1 text-[11.5px] text-ink-2 transition hover:border-brand/40 hover:bg-brand-50/50 hover:text-ink disabled:opacity-50"
                    >
                      {chip.label}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex items-center gap-1.5">
                  {(
                    [
                      ["all", "Tất cả"],
                      ["avatar", "Frame Avatar"],
                      ["invitation", "Thiệp mời"],
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setFilter(id)}
                      className={cx(
                        "cursor-pointer rounded-full border px-3 py-1 text-xs font-medium transition",
                        filter === id ? "border-ink bg-ink text-white" : "border-line bg-canvas text-ink-2 hover:bg-white",
                      )}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {filteredTemplates.map((tpl) => {
                    const active = spec.style === tpl.spec.style && spec.primary === tpl.spec.primary;
                    return (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => setSpec({ ...tpl.spec })}
                        className={cx(
                          "group relative cursor-pointer rounded-2xl border p-2 text-left transition",
                          active ? "border-brand bg-brand-50/35 ring-1 ring-brand/25" : "border-line bg-canvas/50 hover:border-ink-3/40 hover:bg-white",
                        )}
                      >
                        <MiniCanvasThumb spec={tpl.spec} />
                        <div className="mt-2 truncate text-xs font-semibold text-ink">{tpl.name}</div>
                        <div className="text-[10.5px] text-ink-3">{tpl.category}</div>
                        {active && (
                          <span className="absolute right-3 top-3 grid size-5 place-items-center rounded-full bg-brand text-white shadow">
                            <Check className="size-3" />
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Live fine-tuning controls */}
            <div className="space-y-4 border-t border-line pt-4">
              <div className="text-xs font-semibold text-ink-2">Tuỳ chỉnh nội dung & màu sắc trực tiếp</div>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Tiêu đề chính trên khung">
                  <Input value={spec.title} onChange={(e) => setSpec((s) => ({ ...s, title: e.target.value }))} maxLength={44} className="h-9 text-sm" />
                </Field>
                <Field label="Nhãn phía trên">
                  <Input value={spec.badge} onChange={(e) => setSpec((s) => ({ ...s, badge: e.target.value }))} maxLength={36} className="h-9 text-sm" />
                </Field>
                <Field label="Dòng phụ / Ngày giờ" className="sm:col-span-2">
                  <Input value={spec.subtitle} onChange={(e) => setSpec((s) => ({ ...s, subtitle: e.target.value }))} maxLength={56} className="h-9 text-sm" />
                </Field>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {(
                  [
                    ["primary", "Màu chính"],
                    ["secondary", "Màu nhấn"],
                    ["bgColor", "Màu nền"],
                    ["textColor", "Màu chữ"],
                  ] as const
                ).map(([k, label]) => (
                  <Field key={k} label={label}>
                    <div className="flex items-center gap-1.5 rounded-xl border border-line p-1">
                      <input
                        type="color"
                        value={spec[k]}
                        onChange={(e) => setSpec((s) => ({ ...s, [k]: e.target.value }))}
                        className="h-7 w-8"
                      />
                      <span className="font-mono text-[11px] text-ink-3">{spec[k]}</span>
                    </div>
                  </Field>
                ))}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <Field label="Kiểu ô ảnh trong suốt">
                  <Segmented
                    value={spec.slotShape}
                    onChange={(v) => setSpec((s) => ({ ...s, slotShape: v }))}
                    options={[
                      { value: "circle", label: "Tròn" },
                      { value: "rounded", label: "Bo góc" },
                      { value: "rect", label: "Vuông" },
                    ]}
                  />
                </Field>
                <label className="flex items-center gap-2 pt-4 text-xs font-medium text-ink-2">
                  <Switch checked={spec.includePhoto} onChange={(v) => setSpec((s) => ({ ...s, includePhoto: v }))} />
                  Có ô đặt ảnh
                </label>
              </div>
            </div>
          </div>

          {/* Right: Live High-Res Preview & Apply */}
          <div className="flex flex-col justify-between bg-surface-2 p-5">
            <div className="flex flex-1 flex-col items-center justify-center">
              <div className="mb-2.5 flex items-center gap-2 text-xs font-medium text-ink-3">
                <span>Xem trước PNG trong suốt ({spec.type === "invitation" ? "1080×1350" : "1080×1080"}px)</span>
              </div>
              <div className="checker relative w-full max-w-[340px] overflow-hidden rounded-2xl border border-line shadow-lift">
                <canvas
                  ref={previewRef}
                  className={cx("block w-full", spec.type === "invitation" ? "aspect-[4/5]" : "aspect-square")}
                />
              </div>
              <p className="mt-3 text-center text-[11.5px] text-ink-3">
                Vùng caro trắng-xám là <b>ô trong suốt thực sự</b> — ảnh chân dung của khách sẽ tự lồng gọn phía sau khung.
              </p>
            </div>

            <div className="mt-5 space-y-3 border-t border-line pt-4">
              <label className="flex items-center justify-between gap-2 text-xs text-ink-2">
                <span>Tự đồng bộ màu trang sự kiện theo khung này</span>
                <Switch checked={syncTheme} onChange={setSyncTheme} />
              </label>
              <div className="flex gap-2">
                <Button variant="secondary" className="flex-1" onClick={onClose}>
                  Huỷ
                </Button>
                <Button className="flex-[1.5]" loading={applying} onClick={applyDesign}>
                  <Sparkles className="size-4" /> Áp dụng khung này
                </Button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
