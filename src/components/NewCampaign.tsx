"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowRight, Check, LayoutGrid, Lock, Mail, Sparkles, UserRoundCheck, Wand2 } from "lucide-react";
import { api, Button, cx, Field, Input, Textarea, useToast } from "./ui";
import { VoiceMic } from "./VoiceMic";
import { AiFrameDesigner, type GeneratedFramePayload } from "./editor/AiFrameDesigner";
import { TEMPLATES, type BgStyle, type FontId, type TemplateId } from "@/lib/types";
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

export function NewCampaign({ canInvite, premium, canAiCreator = false, starter }: { canInvite: boolean; premium: boolean; canAiCreator?: boolean; starter?: CommunityStarter }) {
  const router = useRouter();
  const toast = useToast();
  const [type, setType] = useState<"avatar" | "invitation">(starter && (starter.type === "avatar" || canInvite) ? starter.type : "avatar");
  const [template, setTemplate] = useState<TemplateId>(
    starter ? (TEMPLATES[starter.template]?.premium && !premium ? "aura" : starter.template) : "aura",
  );
  const [title, setTitle] = useState(starter?.title || "");
  const [loading, setLoading] = useState(false);

  // v2 AI quick-setup state
  const [aiPrompt, setAiPrompt] = useState("");
  const [aiBusy, setAiBusy] = useState(false);
  const [aiDraft, setAiDraft] = useState<AiSuggestion | null>(null);
  const [designerOpen, setDesignerOpen] = useState(false);
  const [designedFrame, setDesignedFrame] = useState<GeneratedFramePayload | null>(null);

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
      const starterPatch = starter
        ? {
            primary: starter.primary,
            secondary: starter.secondary,
            background: starter.background,
            text: starter.text,
            headline: starter.title,
            hashtag: starter.hashtag,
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
      const r = await api<{ id: string }>("/api/campaigns", {
        method: "POST",
        json: {
          type,
          title,
          template,
          themePatch: designedFrame?.palette.primary
            ? { ...(themePatch ?? {}), ...designedFrame.palette }
            : themePatch,
          frameUrl: designedFrame?.url ?? starter?.frameUrl,
          frameWidth: designedFrame?.width ?? starter?.width,
          frameHeight: designedFrame?.height ?? starter?.height,
          photoSlot: designedFrame?.photo ?? starter?.photoSlot,
          defaultTexts: starter?.defaultTexts,
        },
      });
      router.push(`/dashboard/c/${r.id}`);
    } catch (e) {
      toast((e as Error).message, "bad");
      setLoading(false);
    }
  }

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

        {designedFrame && (
          <div className="mt-3 flex items-center gap-3 rounded-xl border border-brand/25 bg-brand-50/35 p-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={designedFrame.url} alt="" className="checker size-14 rounded-lg border border-line object-contain" />
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold text-brand">Đã thiết kế sẵn khung PNG trong suốt bằng AI</div>
              <div className="text-xs text-ink-2">Sẽ tự động áp dụng ngay khi bạn bấm Tạo chiến dịch.</div>
            </div>
            <Button variant="ghost" size="sm" onClick={() => setDesignerOpen(true)}>Sửa khung</Button>
          </div>
        )}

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

        {aiDraft && (
          <div className="mt-4 rounded-2xl border border-brand/25 bg-brand-50/35 p-4 animate-in">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-brand">
                <Check className="size-4" /> {aiDraft.summary}
              </div>
              <div className="flex items-center gap-1.5">
                {[aiDraft.primary, aiDraft.secondary, aiDraft.background, aiDraft.text].map((hex, i) => (
                  <span key={i} className="size-4 rounded-full border border-black/15" style={{ background: hex }} title={hex} />
                ))}
              </div>
            </div>
            <div className="mt-3 grid gap-2 text-xs text-ink-2 sm:grid-cols-3">
              <div className="rounded-xl bg-white/80 p-2.5 border border-line-subtle">
                <div className="text-[11px] text-ink-3">Tiêu đề trang khách</div>
                <div className="mt-0.5 font-semibold text-ink line-clamp-1">{aiDraft.headline}</div>
              </div>
              <div className="rounded-xl bg-white/80 p-2.5 border border-line-subtle">
                <div className="text-[11px] text-ink-3">Hashtag & CTA</div>
                <div className="mt-0.5 font-semibold text-ink line-clamp-1">{aiDraft.hashtag} · {aiDraft.ctaText}</div>
              </div>
              <div className="rounded-xl bg-white/80 p-2.5 border border-line-subtle">
                <div className="text-[11px] text-ink-3">Caption mẫu</div>
                <div className="mt-0.5 line-clamp-1 text-ink-2">{aiDraft.caption}</div>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-brand/15 pt-3.5">
              <span className="text-xs text-ink-2">Sẵn sàng mở trình thiết kế 1 màn hình để chỉnh bố cục, khung ảnh & xuất bản.</span>
              <div className="flex flex-wrap gap-2">
                <Button type="button" variant="secondary" size="sm" onClick={() => setDesignerOpen(true)}>
                  <Sparkles className="size-3.5 text-brand" /> Vẽ ảnh khung AI từ mô tả này
                </Button>
                <Button type="button" size="sm" loading={loading} onClick={create}>
                  Mở Studio & Chỉnh sửa ngay <ArrowRight className="size-3.5" />
                </Button>
              </div>
            </div>
          </div>
        )}
      </section>
      )}

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="space-y-6">
          <section className="rounded-2xl border border-line bg-white p-6 shadow-soft">
            <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-ink">1. Bạn muốn tạo gì?</h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {[
                { v: "avatar" as const, icon: UserRoundCheck, t: "Frame avatar", d: "Khách tải ảnh, AI căn mặt vào khung, tải về đổi ảnh đại diện." },
                { v: "invitation" as const, icon: Mail, t: "Thiệp mời", d: "Khách nhập tên (và ảnh), nhận thiệp mời cá nhân hoá để chia sẻ." },
              ].map((o) => {
                const locked = o.v === "invitation" && !canInvite;
                return (
                  <button
                    key={o.v}
                    disabled={locked}
                    onClick={() => {
                      setType(o.v);
                      setTemplate(o.v === "invitation" && premium ? "paper" : "aura");
                    }}
                    className={cx(
                      "relative cursor-pointer rounded-2xl border p-4 text-left transition disabled:cursor-not-allowed disabled:opacity-50",
                      type === o.v
                        ? "border-brand bg-brand-50/45 ring-1 ring-brand/25"
                        : "border-line bg-canvas/50 hover:border-ink-3/40 hover:bg-white",
                    )}
                  >
                    <span className={cx("grid size-10 place-items-center rounded-xl border transition", type === o.v ? "border-brand/25 bg-white text-brand" : "border-line bg-white text-ink-3")}>
                      <o.icon className="size-5" />
                    </span>
                    <div className="mt-3.5 font-semibold text-ink">{o.t}</div>
                    <div className="mt-1 text-sm leading-relaxed text-ink-3">{o.d}</div>
                    {locked && <Lock className="absolute right-3.5 top-3.5 size-4 text-ink-3" />}
                  </button>
                );
              })}
            </div>
          </section>

          <section className="rounded-2xl border border-line bg-white p-6 shadow-soft">
            <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-ink">2. Chọn giao diện trang</h2>
            <p className="mt-1 text-sm text-ink-3">Có thể đổi và tuỳ biến bất kỳ lúc nào.</p>
            <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4">
              {(Object.keys(TEMPLATES) as TemplateId[]).map((id) => {
                const t = TEMPLATES[id];
                const locked = t.premium && !premium;
                return (
                  <button
                    key={id}
                    disabled={locked}
                    onClick={() => setTemplate(id)}
                    className={cx(
                      "group cursor-pointer rounded-2xl border p-1.5 text-left transition disabled:cursor-not-allowed disabled:opacity-60",
                      template === id ? "border-brand bg-brand-50/30 ring-1 ring-brand/25" : "border-line-subtle bg-canvas/40 hover:border-line hover:bg-white",
                    )}
                  >
                    <TemplateThumb id={id} />
                    <div className="flex items-center justify-between px-1 pb-0.5 pt-2">
                      <span className="text-sm font-semibold text-ink">{t.name}</span>
                      {locked ? <Lock className="size-3.5 text-ink-3" /> : t.premium ? <span className="rounded-full bg-brand-50 px-1.5 py-0.5 text-[10px] font-semibold text-brand">Pro</span> : null}
                    </div>
                    <div className="px-1 pb-1 text-xs text-ink-3">{t.desc}</div>
                  </button>
                );
              })}
            </div>
          </section>
        </div>

        <aside className="h-fit rounded-2xl border border-line bg-white p-6 shadow-soft lg:sticky lg:top-10">
          <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-ink">3. Đặt tên chiến dịch</h2>
          <Field label="Tên hiển thị" className="mt-4" hint="Ví dụ: Year End Party 2026, Kick-off Q1…">
            <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Year End Party 2026" onKeyDown={(e) => e.key === "Enter" && title.trim().length >= 2 && create()} />
          </Field>
          <Button className="mt-5 w-full" size="lg" disabled={title.trim().length < 2} loading={loading} onClick={create}>
            {aiDraft ? "Tạo chiến dịch từ bản AI" : "Tạo & bắt đầu thiết kế"} <ArrowRight className="size-4" />
          </Button>
          {aiDraft && (
            <p className="mt-2.5 text-center text-xs text-ink-3">
              Mọi màu sắc, tiêu đề & hashtag đã được điền sẵn vào trình chỉnh sửa.
            </p>
          )}
        </aside>
      </div>
      <AiFrameDesigner
        open={designerOpen}
        defaultType={type}
        campaignTitle={title || "Sự kiện doanh nghiệp 2026"}
        initialPrompt={aiPrompt}
        onClose={() => setDesignerOpen(false)}
        onApply={(payload) => {
          setDesignedFrame(payload);
          if (!title.trim()) setTitle("Chiến dịch thiết kế AI");
        }}
      />
    </div>
  );
}
