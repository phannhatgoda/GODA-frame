"use client";
import { useRef, useState } from "react";
import JSZip from "jszip";
import { Archive, Download, FileImage, Loader2, Minimize2, Trash2, Upload } from "lucide-react";
import { loadImage } from "@/lib/client/render";
import { Button, Field, Segmented } from "../ui";

interface CompressedItem {
  id: string;
  name: string;
  origSize: number;
  newSize: number;
  url: string;
  blob: Blob;
  width: number;
  height: number;
}

function fmtBytes(b: number) {
  if (b < 1024) return `${b} B`;
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`;
  return `${(b / (1024 * 1024)).toFixed(2)} MB`;
}

export function CompressImageTool() {
  const fileRef = useRef<HTMLInputElement>(null);
  const [format, setFormat] = useState<"image/webp" | "image/jpeg" | "image/png">("image/webp");
  const [quality, setQuality] = useState(82);
  const [maxW, setMaxW] = useState(1920);
  const [items, setItems] = useState<CompressedItem[]>([]);
  const [busy, setBusy] = useState(false);
  const [zipping, setZipping] = useState(false);

  const ext = format === "image/webp" ? "webp" : format === "image/jpeg" ? "jpg" : "png";

  async function processFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    setBusy(true);
    const results: CompressedItem[] = [];
    try {
      const list = Array.from(files).slice(0, 30);
      for (const file of list) {
        try {
          const srcUrl = URL.createObjectURL(file);
          const img = await loadImage(srcUrl);
          const ow = img.naturalWidth || 1080;
          const oh = img.naturalHeight || 1080;
          const scale = maxW > 0 && ow > maxW ? maxW / ow : 1;
          const nw = Math.max(1, Math.round(ow * scale));
          const nh = Math.max(1, Math.round(oh * scale));

          const cv = document.createElement("canvas");
          cv.width = nw;
          cv.height = nh;
          const ctx = cv.getContext("2d")!;
          if (format === "image/jpeg") {
            ctx.fillStyle = "#FFFFFF";
            ctx.fillRect(0, 0, nw, nh);
          }
          ctx.drawImage(img, 0, 0, nw, nh);
          URL.revokeObjectURL(srcUrl);

          const blob = await new Promise<Blob>((res, rej) =>
            cv.toBlob((b) => (b ? res(b) : rej(new Error("Encode failed"))), format, quality / 100),
          );
          const baseName = file.name.replace(/\.[^.]+$/, "");
          results.push({
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            name: `${baseName}.${ext}`,
            origSize: file.size,
            newSize: blob.size,
            url: URL.createObjectURL(blob),
            blob,
            width: nw,
            height: nh,
          });
        } catch {}
      }
      setItems((prev) => [...results, ...prev]);
    } finally {
      setBusy(false);
    }
  }

  async function downloadAllZip() {
    if (items.length === 0) return;
    setZipping(true);
    try {
      const zip = new JSZip();
      items.forEach((it, idx) => {
        zip.file(`${String(idx + 1).padStart(2, "0")}-${it.name}`, it.blob);
      });
      const out = await zip.generateAsync({ type: "blob" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(out);
      a.download = `nen-anh-${Date.now()}.zip`;
      a.click();
    } finally {
      setZipping(false);
    }
  }

  const totalOrig = items.reduce((s, x) => s + x.origSize, 0);
  const totalNew = items.reduce((s, x) => s + x.newSize, 0);
  const savedPct = totalOrig > 0 ? Math.max(0, Math.round(((totalOrig - totalNew) / totalOrig) * 100)) : 0;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-[-0.025em] text-ink sm:text-3xl">Nén & đổi định dạng ảnh hàng loạt miễn phí</h1>
        <p className="mt-1.5 text-sm text-ink-2">
          Giảm tới 70–85% dung lượng ảnh (chuyển PNG/JPG sang WebP siêu nhẹ cho web & landing page) — xử lý tối đa 30 ảnh cùng lúc, tải trọn bộ `.zip` ngay trên trình duyệt.
        </p>
      </div>

      <div className="grid gap-4 rounded-3xl border border-line bg-white p-5 shadow-soft sm:grid-cols-3">
        <Field label="Định dạng đầu ra">
          <Segmented
            className="w-full"
            value={format}
            onChange={setFormat}
            options={[
              { value: "image/webp", label: "WebP (nhẹ nhất)" },
              { value: "image/jpeg", label: "JPG" },
              { value: "image/png", label: "PNG" },
            ]}
          />
        </Field>
        <Field label={`Chất lượng nén: ${quality}%`} hint="Khuyên dùng 78–85% để vừa nhẹ vừa nét">
          <input type="range" min={30} max={100} value={quality} onChange={(e) => setQuality(+e.target.value)} className="mt-2.5 w-full" />
        </Field>
        <Field label="Giới hạn chiều rộng tối đa">
          <Segmented
            className="w-full"
            value={String(maxW)}
            onChange={(v) => setMaxW(Number(v))}
            options={[
              { value: "0", label: "Giữ gốc" },
              { value: "1920", label: "1920px" },
              { value: "1200", label: "1200px" },
            ]}
          />
        </Field>
      </div>

      <input
        ref={fileRef}
        type="file"
        multiple
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={(e) => {
          processFiles(e.target.files);
          e.target.value = "";
        }}
      />

      <button
        type="button"
        onClick={() => fileRef.current?.click()}
        className="flex w-full cursor-pointer flex-col items-center justify-center rounded-3xl border-2 border-dashed border-line bg-white px-6 py-12 text-center shadow-soft transition hover:border-brand/60 hover:bg-brand-50/20"
      >
        <span className="grid size-13 place-items-center rounded-2xl bg-brand-50 text-brand">
          {busy ? <Loader2 className="size-6 animate-spin" /> : <Upload className="size-6" />}
        </span>
        <span className="mt-3 text-base font-semibold text-ink">
          {busy ? "Đang nén ảnh trên thiết bị của bạn…" : "Bấm chọn 1 hoặc nhiều ảnh (tối đa 30 ảnh/lần)"}
        </span>
        <span className="mt-1 text-xs text-ink-3">Hỗ trợ PNG, JPG, WebP · Chỉnh thông số ở trên trước khi tải ảnh lên</span>
      </button>

      {items.length > 0 && (
        <div className="space-y-3 rounded-3xl border border-line bg-white p-5 shadow-soft">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-ink">
              <Minimize2 className="size-4 text-brand" />
              <span>Đã nén {items.length} ảnh</span>
              <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-700">
                Giảm {savedPct}% ({fmtBytes(totalOrig)} → {fmtBytes(totalNew)})
              </span>
            </div>
            <div className="flex items-center gap-2">
              {items.length > 1 && (
                <Button size="sm" loading={zipping} onClick={downloadAllZip}>
                  <Archive className="size-3.5" /> Tải tất cả (.zip)
                </Button>
              )}
              <Button variant="ghost" size="sm" onClick={() => setItems([])}>
                <Trash2 className="size-3.5" /> Xoá danh sách
              </Button>
            </div>
          </div>

          <div className="divide-y divide-line">
            {items.map((it) => {
              const pct = it.origSize > 0 ? Math.round(((it.origSize - it.newSize) / it.origSize) * 100) : 0;
              return (
                <div key={it.id} className="flex flex-wrap items-center gap-3 py-2.5">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={it.url} alt="" className="size-12 shrink-0 rounded-lg border border-line object-cover" />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium text-ink">{it.name}</div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-ink-3">
                      <span>{it.width}×{it.height}px</span>
                      <span>·</span>
                      <span>{fmtBytes(it.origSize)} → <b className="text-ink">{fmtBytes(it.newSize)}</b></span>
                      {pct > 0 && <span className="font-semibold text-emerald-700">(-{pct}%)</span>}
                    </div>
                  </div>
                  <a
                    href={it.url}
                    download={it.name}
                    className="inline-flex h-8 items-center gap-1 rounded-xl border border-line bg-canvas px-3 text-xs font-semibold text-ink transition hover:border-brand hover:text-brand"
                  >
                    <Download className="size-3.5" /> Tải về
                  </a>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
