"use client";
import { useEffect, useRef, useState } from "react";
import { Download, Loader2, RefreshCw, Scissors, Upload } from "lucide-react";
import { removeBackground, warmup } from "@/lib/client/ai";
import { loadImage } from "@/lib/client/render";
import { Button, Segmented } from "../ui";

const BG_SWATCHES = ["#FFFFFF", "#0C0A09", "#FF5A1F", "#2563EB", "#10B981", "#F59E0B", "#EC4899", "#F3E8FF"];

export function RemoveBgTool() {
  const fileRef = useRef<HTMLInputElement>(null);
  const [srcUrl, setSrcUrl] = useState<string | null>(null);
  const [origImg, setOrigImg] = useState<HTMLImageElement | null>(null);
  const [cutoutCanvas, setCutoutCanvas] = useState<HTMLCanvasElement | null>(null);
  const [mode, setMode] = useState<"transparent" | "color" | "blur">("transparent");
  const [bgColor, setBgColor] = useState("#FFFFFF");
  const [resultUrl, setResultUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    warmup("seg");
  }, []);

  // Re-compose final image whenever mode or color changes
  useEffect(() => {
    if (!cutoutCanvas || !origImg) return;
    const W = cutoutCanvas.width;
    const H = cutoutCanvas.height;
    const out = document.createElement("canvas");
    out.width = W;
    out.height = H;
    const ctx = out.getContext("2d")!;

    if (mode === "color") {
      ctx.fillStyle = bgColor;
      ctx.fillRect(0, 0, W, H);
    } else if (mode === "blur") {
      ctx.save();
      ctx.filter = `blur(${Math.max(8, Math.round(W / 45))}px)`;
      ctx.drawImage(origImg, 0, 0, W, H);
      ctx.restore();
    }
    ctx.drawImage(cutoutCanvas, 0, 0, W, H);
    setResultUrl(out.toDataURL("image/png"));
  }, [cutoutCanvas, origImg, mode, bgColor]);

  async function onFile(file?: File) {
    if (!file) return;
    setErr(null);
    setBusy(true);
    try {
      const url = URL.createObjectURL(file);
      setSrcUrl(url);
      const img = await loadImage(url);
      setOrigImg(img);
      const cut = await removeBackground(img);
      setCutoutCanvas(cut);
    } catch (e) {
      setErr((e as Error).message || "Không thể tách nền ảnh này. Vui lòng thử ảnh chân dung rõ nét hơn.");
    } finally {
      setBusy(false);
    }
  }

  function download() {
    if (!resultUrl) return;
    const a = document.createElement("a");
    a.href = resultUrl;
    a.download = `xoa-nen-${Date.now()}.png`;
    a.click();
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-[-0.025em] text-ink sm:text-3xl">Xoá phông nền ảnh AI miễn phí</h1>
        <p className="mt-1.5 text-sm text-ink-2">
          Tách nền chân dung tự động bằng AI ngay trên trình duyệt (MediaPipe) — không giới hạn lượt, không đóng dấu watermark, không gửi ảnh lên máy chủ.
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

      {!srcUrl ? (
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="flex w-full cursor-pointer flex-col items-center justify-center rounded-3xl border-2 border-dashed border-line bg-white px-6 py-16 text-center shadow-soft transition hover:border-brand/60 hover:bg-brand-50/20"
        >
          <span className="grid size-14 place-items-center rounded-2xl bg-brand-50 text-brand">
            <Upload className="size-7" />
          </span>
          <span className="mt-4 text-base font-semibold text-ink">Bấm chọn ảnh để tách nền AI</span>
          <span className="mt-1 text-xs text-ink-3">Hỗ trợ PNG, JPG, WebP · Xử lý trong 2–3 giây ngay trên thiết bị</span>
        </button>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
          <div className="overflow-hidden rounded-3xl border border-line bg-white p-4 shadow-soft">
            <div className="checker relative flex min-h-[340px] items-center justify-center overflow-hidden rounded-2xl border border-line/60">
              {busy ? (
                <div className="flex flex-col items-center gap-2 py-16 text-sm text-ink-2">
                  <Loader2 className="size-8 animate-spin text-brand" />
                  <span>AI đang tách chủ thể khỏi phông nền…</span>
                </div>
              ) : resultUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={resultUrl} alt="Ảnh đã xoá nền" className="max-h-[480px] max-w-full object-contain" />
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={srcUrl} alt="Ảnh gốc" className="max-h-[480px] max-w-full object-contain opacity-60" />
              )}
            </div>
            {err && <p className="mt-3 rounded-xl bg-red-50 px-3.5 py-2.5 text-xs text-red-700">{err}</p>}
            {resultUrl && (
              <p className="mt-2.5 text-center text-xs text-ink-3">
                Mẹo trên điện thoại (Zalo/Facebook): có thể nhấn giữ trực tiếp vào ảnh phía trên → <b>Lưu ảnh</b>.
              </p>
            )}
          </div>

          <div className="space-y-4 rounded-3xl border border-line bg-white p-5 shadow-soft">
            <div className="flex items-center gap-2 text-sm font-semibold text-ink">
              <Scissors className="size-4 text-brand" /> Tuỳ chọn nền sau khi tách
            </div>
            <Segmented
              className="w-full"
              value={mode}
              onChange={setMode}
              options={[
                { value: "transparent", label: "Trong suốt" },
                { value: "color", label: "Nền màu" },
                { value: "blur", label: "Xoá phông mờ" },
              ]}
            />

            {mode === "color" && (
              <div className="space-y-2.5">
                <div className="flex flex-wrap gap-2">
                  {BG_SWATCHES.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setBgColor(c)}
                      className={`size-8 cursor-pointer rounded-full border-2 transition ${
                        bgColor === c ? "scale-110 border-brand" : "border-black/10"
                      }`}
                      style={{ background: c }}
                      title={c}
                    />
                  ))}
                </div>
                <div className="flex items-center gap-2 rounded-xl border border-line p-1.5">
                  <input type="color" value={bgColor} onChange={(e) => setBgColor(e.target.value)} className="h-7 w-9 shrink-0" />
                  <span className="font-mono text-xs text-ink-3">{bgColor}</span>
                </div>
              </div>
            )}

            <div className="space-y-2 border-t border-line pt-4">
              <Button className="w-full" size="lg" disabled={!resultUrl || busy} onClick={download}>
                <Download className="size-4" /> Tải ảnh PNG chất lượng gốc
              </Button>
              <Button variant="secondary" className="w-full" onClick={() => fileRef.current?.click()}>
                <RefreshCw className="size-4" /> Chọn ảnh khác
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
