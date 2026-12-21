"use client";
import { useEffect, useRef, useState } from "react";
import { Crop, Download, RefreshCw, ScanFace, Upload } from "lucide-react";
import { detectFace, warmup } from "@/lib/client/ai";
import { loadImage } from "@/lib/client/render";
import { Button, Field } from "../ui";

const PRESETS = [
  { id: "avatar", label: "Avatar FB / Zalo", ratio: "1:1", w: 1080, h: 1080 },
  { id: "portrait", label: "Bài đăng dọc", ratio: "4:5", w: 1080, h: 1350 },
  { id: "story", label: "Story / Reels / TikTok", ratio: "9:16", w: 1080, h: 1920 },
  { id: "fb-cover", label: "Ảnh bìa Facebook", ratio: "2.6:1", w: 1640, h: 624 },
  { id: "og", label: "Thumbnail Link / OG", ratio: "1.9:1", w: 1200, h: 630 },
] as const;

export function SocialResizeTool() {
  const fileRef = useRef<HTMLInputElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [presetId, setPresetId] = useState<(typeof PRESETS)[number]["id"]>("avatar");
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [zoom, setZoom] = useState(1);
  const [ox, setOx] = useState(0); // -0.5..0.5
  const [oy, setOy] = useState(0); // -0.5..0.5
  const [aiBusy, setAiBusy] = useState(false);
  const [aiMsg, setAiMsg] = useState<string | null>(null);

  const preset = PRESETS.find((p) => p.id === presetId) ?? PRESETS[0];

  useEffect(() => {
    warmup("face");
  }, []);

  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv || !img) return;
    cv.width = preset.w;
    cv.height = preset.h;
    const ctx = cv.getContext("2d")!;
    ctx.fillStyle = "#171717";
    ctx.fillRect(0, 0, preset.w, preset.h);

    const iw = img.naturalWidth || 1080;
    const ih = img.naturalHeight || 1080;
    const baseScale = Math.max(preset.w / iw, preset.h / ih);
    const s = baseScale * zoom;
    const dw = iw * s;
    const dh = ih * s;
    const dx = (preset.w - dw) / 2 + ox * preset.w;
    const dy = (preset.h - dh) / 2 + oy * preset.h;
    ctx.drawImage(img, dx, dy, dw, dh);
  }, [img, preset, zoom, ox, oy]);

  async function onFile(file?: File) {
    if (!file) return;
    setAiMsg(null);
    const url = URL.createObjectURL(file);
    const loaded = await loadImage(url);
    setImg(loaded);
    setZoom(1);
    setOx(0);
    setOy(0);
  }

  async function autoCenterFace() {
    if (!img) return;
    setAiBusy(true);
    setAiMsg(null);
    try {
      const box = await detectFace(img);
      if (!box) {
        setAiMsg("Không phát hiện rõ khuôn mặt trong ảnh này.");
        return;
      }
      const iw = img.naturalWidth || 1080;
      const ih = img.naturalHeight || 1080;
      const faceCx = (box.x + box.w / 2) / iw;
      const faceCy = (box.y + box.h / 2) / ih;
      const baseScale = Math.max(preset.w / iw, preset.h / ih);
      const dw = iw * baseScale * zoom;
      const dh = ih * baseScale * zoom;
      const targetOx = ((0.5 - faceCx) * dw) / preset.w;
      const targetOy = ((0.44 - faceCy) * dh) / preset.h;
      setOx(Math.max(-0.5, Math.min(0.5, targetOx)));
      setOy(Math.max(-0.5, Math.min(0.5, targetOy)));
      setAiMsg("AI đã tự căn khuôn mặt vào tâm khung!");
    } catch {
      setAiMsg("Không thể chạy AI căn mặt trên trình duyệt này.");
    } finally {
      setAiBusy(false);
    }
  }

  function download() {
    const cv = canvasRef.current;
    if (!cv) return;
    const a = document.createElement("a");
    a.href = cv.toDataURL("image/jpeg", 0.93);
    a.download = `${preset.id}-${preset.w}x${preset.h}.jpg`;
    a.click();
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-[-0.025em] text-ink sm:text-3xl">Cắt ảnh chuẩn kích thước Mạng xã hội + AI căn mặt</h1>
        <p className="mt-1.5 text-sm text-ink-2">
          1 chạm cắt đúng kích thước chuẩn Avatar Facebook/Zalo, Ảnh bìa, Story/TikTok 9:16 và Thumbnail OG — tích hợp AI tự nhận diện & căn giữa khuôn mặt.
        </p>
      </div>

      {/* Preset Selector */}
      <div className="flex flex-wrap gap-2">
        {PRESETS.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => setPresetId(p.id)}
            className={`cursor-pointer rounded-xl border px-3 py-2 text-left text-xs transition ${
              presetId === p.id
                ? "border-brand bg-brand-50/70 text-ink shadow-sm"
                : "border-line bg-white text-ink-2 hover:border-ink-3/40"
            }`}
          >
            <div className="font-semibold">{p.label}</div>
            <div className="font-mono text-[10.5px] text-ink-3">
              {p.ratio} · {p.w}×{p.h}
            </div>
          </button>
        ))}
      </div>

      <input
        ref={fileRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={(e) => {
          onFile(e.target.files?.[0]);
          e.target.value = "";
        }}
      />

      {!img ? (
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="flex w-full cursor-pointer flex-col items-center justify-center rounded-3xl border-2 border-dashed border-line bg-white px-6 py-16 text-center shadow-soft transition hover:border-brand/60 hover:bg-brand-50/20"
        >
          <span className="grid size-14 place-items-center rounded-2xl bg-brand-50 text-brand">
            <Upload className="size-7" />
          </span>
          <span className="mt-4 text-base font-semibold text-ink">Chọn ảnh cần cắt chuẩn kích thước MXH</span>
          <span className="mt-1 text-xs text-ink-3">Xử lý trực tiếp trên trình duyệt · Xuất JPG sắc nét</span>
        </button>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
          <div className="flex flex-col items-center justify-center rounded-3xl border border-line bg-white p-4 shadow-soft">
            <canvas
              ref={canvasRef}
              className="max-h-[480px] max-w-full rounded-2xl border border-line shadow-sm"
              style={{ aspectRatio: `${preset.w}/${preset.h}` }}
            />
            <div className="mt-2.5 text-xs text-ink-3">
              Kích thước xuất: <b className="font-mono text-ink">{preset.w}×{preset.h}px</b> ({preset.label})
            </div>
          </div>

          <div className="space-y-4 rounded-3xl border border-line bg-white p-5 shadow-soft">
            <div className="flex items-center gap-2 text-sm font-semibold text-ink">
              <Crop className="size-4 text-brand" /> Căn chỉnh khung hình
            </div>

            <Button variant="secondary" className="w-full" loading={aiBusy} onClick={autoCenterFace}>
              <ScanFace className="size-4 text-brand" /> AI tự căn khuôn mặt
            </Button>
            {aiMsg && <p className="rounded-xl bg-brand-50/60 px-3 py-2 text-xs text-ink-2">{aiMsg}</p>}

            <Field label={`Phóng to: ${Math.round(zoom * 100)}%`}>
              <input type="range" min={1} max={2.5} step={0.02} value={zoom} onChange={(e) => setZoom(+e.target.value)} className="w-full" />
            </Field>
            <Field label="Dịch ngang">
              <input type="range" min={-0.4} max={0.4} step={0.01} value={ox} onChange={(e) => setOx(+e.target.value)} className="w-full" />
            </Field>
            <Field label="Dịch dọc">
              <input type="range" min={-0.4} max={0.4} step={0.01} value={oy} onChange={(e) => setOy(+e.target.value)} className="w-full" />
            </Field>

            <div className="space-y-2 border-t border-line pt-4">
              <Button className="w-full" size="lg" onClick={download}>
                <Download className="size-4" /> Tải ảnh ({preset.w}×{preset.h})
              </Button>
              <Button variant="ghost" className="w-full" onClick={() => fileRef.current?.click()}>
                <RefreshCw className="size-4" /> Chọn ảnh khác
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
