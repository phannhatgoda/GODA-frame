"use client";
import { useRef, useState } from "react";
import { Download, Eraser, RefreshCw, RotateCcw, Upload, Wand2 } from "lucide-react";
import { eraseSlotBackground } from "@/lib/client/cutout";
import { loadImage } from "@/lib/client/render";
import type { PhotoSlot } from "@/lib/types";
import { Button, Field, Segmented } from "../ui";

export function HolePunchTool() {
  const fileRef = useRef<HTMLInputElement>(null);
  const [origUrl, setOrigUrl] = useState<string | null>(null);
  const [resultUrl, setResultUrl] = useState<string | null>(null);
  const [dims, setDims] = useState({ w: 1080, h: 1080 });
  const [shape, setShape] = useState<"circle" | "rounded" | "rect">("circle");
  const [cutMode, setCutMode] = useState<"smart" | "exact">("smart");
  const [cxPct, setCxPct] = useState(50);
  const [cyPct, setCyPct] = useState(50);
  const [sizePct, setSizePct] = useState(58);
  const [tolerance, setTolerance] = useState(36);
  const [feather, setFeather] = useState(2);
  const [busy, setBusy] = useState(false);

  async function onFile(file?: File) {
    if (!file) return;
    const url = URL.createObjectURL(file);
    const img = await loadImage(url);
    setDims({ w: img.naturalWidth || 1080, h: img.naturalHeight || 1080 });
    setOrigUrl(url);
    setResultUrl(null);
  }

  async function punch() {
    if (!origUrl) return;
    setBusy(true);
    try {
      const img = await loadImage(origUrl);
      const side = Math.round(Math.min(dims.w, dims.h) * (sizePct / 100));
      const slot: PhotoSlot = {
        enabled: true,
        shape,
        layer: "below",
        w: side,
        h: side,
        x: Math.round((dims.w * cxPct) / 100 - side / 2),
        y: Math.round((dims.h * cyPct) / 100 - side / 2),
      };
      const blob = await eraseSlotBackground(img, dims.w, dims.h, slot, {
        mode: cutMode,
        tolerance,
        feather,
      });
      setResultUrl(URL.createObjectURL(blob));
    } finally {
      setBusy(false);
    }
  }

  function download() {
    if (!resultUrl) return;
    const a = document.createElement("a");
    a.href = resultUrl;
    a.download = `khung-trong-suot-${Date.now()}.png`;
    a.click();
  }

  const slotWFrac = (Math.min(dims.w, dims.h) * (sizePct / 100)) / dims.w;
  const slotHFrac = (Math.min(dims.w, dims.h) * (sizePct / 100)) / dims.h;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-[-0.025em] text-ink sm:text-3xl">Đục lỗ khung PNG trong suốt miễn phí</h1>
        <p className="mt-1.5 text-sm text-ink-2">
          Chuyển ảnh JPG hoặc thiết kế khung chưa xoá nền thành file PNG có ô tròn/vuông trong suốt chỉ trong 1 chạm — giữ nguyên độ phân giải gốc.
        </p>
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

      {!origUrl ? (
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="flex w-full cursor-pointer flex-col items-center justify-center rounded-3xl border-2 border-dashed border-line bg-white px-6 py-16 text-center shadow-soft transition hover:border-brand/60 hover:bg-brand-50/20"
        >
          <span className="grid size-14 place-items-center rounded-2xl bg-brand-50 text-brand">
            <Upload className="size-7" />
          </span>
          <span className="mt-4 text-base font-semibold text-ink">Tải ảnh khung (JPG / PNG) để đục lỗ trong suốt</span>
          <span className="mt-1 text-xs text-ink-3">Chạy trực tiếp trên trình duyệt · Xuất PNG trong suốt sắc nét</span>
        </button>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
          <div className="overflow-hidden rounded-3xl border border-line bg-white p-4 shadow-soft">
            <div className="checker relative mx-auto flex w-fit max-w-full items-center justify-center overflow-hidden rounded-2xl border border-line/60">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={resultUrl || origUrl}
                alt="Khung xem trước"
                className="block max-h-[500px] max-w-full object-contain"
              />
              {!resultUrl && (
                <div
                  className="pointer-events-none absolute border-2 border-dashed border-brand bg-brand/15 shadow-[0_0_0_9999px_rgba(0,0,0,0.18)]"
                  style={{
                    left: `${cxPct - (slotWFrac * 100) / 2}%`,
                    top: `${cyPct - (slotHFrac * 100) / 2}%`,
                    width: `${slotWFrac * 100}%`,
                    height: `${slotHFrac * 100}%`,
                    borderRadius: shape === "circle" ? "9999px" : shape === "rounded" ? "12%" : "0px",
                  }}
                />
              )}
            </div>
            <div className="mt-2.5 flex items-center justify-between text-xs text-ink-3">
              <span>{resultUrl ? "Đã đục lỗ trong suốt (nền caro = vùng trong suốt)" : "Chỉnh vị trí & kích thước ô nét đứt rồi bấm Đục lỗ"}</span>
              <span className="font-mono">{dims.w}×{dims.h}px</span>
            </div>
          </div>

          <div className="space-y-4 rounded-3xl border border-line bg-white p-5 shadow-soft">
            <div className="flex items-center gap-2 text-sm font-semibold text-ink">
              <Eraser className="size-4 text-brand" /> Căn chỉnh vùng đục lỗ
            </div>

            <Field label="Hình dạng ô">
              <Segmented
                className="w-full"
                value={shape}
                onChange={(v) => { setShape(v); setResultUrl(null); }}
                options={[
                  { value: "circle", label: "Tròn" },
                  { value: "rounded", label: "Bo góc" },
                  { value: "rect", label: "Vuông" },
                ]}
              />
            </Field>

            <Field label={`Vị trí ngang (X): ${cxPct}%`}>
              <input type="range" min={10} max={90} value={cxPct} onChange={(e) => { setCxPct(+e.target.value); setResultUrl(null); }} className="w-full" />
            </Field>
            <Field label={`Vị trí dọc (Y): ${cyPct}%`}>
              <input type="range" min={10} max={90} value={cyPct} onChange={(e) => { setCyPct(+e.target.value); setResultUrl(null); }} className="w-full" />
            </Field>
            <Field label={`Kích thước ô: ${sizePct}%`}>
              <input type="range" min={15} max={92} value={sizePct} onChange={(e) => { setSizePct(+e.target.value); setResultUrl(null); }} className="w-full" />
            </Field>

            <Field label="Chế độ đục lỗ">
              <Segmented
                className="w-full"
                value={cutMode}
                onChange={(v) => { setCutMode(v); setResultUrl(null); }}
                options={[
                  { value: "smart", label: "AI nhận diện nền" },
                  { value: "exact", label: "Đục lỗ đúng hình" },
                ]}
              />
            </Field>

            {cutMode === "smart" ? (
              <Field label={`Độ nhạy xoá nền: ${tolerance}`}>
                <input type="range" min={14} max={72} value={tolerance} onChange={(e) => { setTolerance(+e.target.value); setResultUrl(null); }} className="w-full" />
              </Field>
            ) : (
              <Field label={`Làm mềm viền: ${feather}px`}>
                <input type="range" min={0} max={10} value={feather} onChange={(e) => { setFeather(+e.target.value); setResultUrl(null); }} className="w-full" />
              </Field>
            )}

            <div className="space-y-2 border-t border-line pt-4">
              {!resultUrl ? (
                <Button className="w-full" size="lg" loading={busy} onClick={punch}>
                  <Wand2 className="size-4" /> Đục lỗ trong suốt ngay
                </Button>
              ) : (
                <>
                  <Button className="w-full" size="lg" onClick={download}>
                    <Download className="size-4" /> Tải khung PNG trong suốt
                  </Button>
                  <Button variant="secondary" className="w-full" onClick={() => setResultUrl(null)}>
                    <RotateCcw className="size-4" /> Căn chỉnh lại vị trí
                  </Button>
                </>
              )}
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
