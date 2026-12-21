"use client";
import { useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import { Download, ImageUp, QrCode, X } from "lucide-react";
import { Button, Field, Input, Segmented, Textarea } from "../ui";

type QrKind = "url" | "zalo" | "wifi" | "text";

export function QrTool() {
  const logoRef = useRef<HTMLInputElement>(null);
  const [kind, setKind] = useState<QrKind>("url");
  const [urlVal, setUrlVal] = useState("https://khunghinh.app");
  const [zaloPhone, setZaloPhone] = useState("");
  const [wifiSsid, setWifiSsid] = useState("");
  const [wifiPass, setWifiPass] = useState("");
  const [textVal, setTextVal] = useState("");
  const [fg, setFg] = useState("#0C0A09");
  const [bg, setBg] = useState("#FFFFFF");
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string>("");

  const payload = (() => {
    if (kind === "url") return urlVal.trim() || "https://khunghinh.app";
    if (kind === "zalo") {
      const digits = zaloPhone.replace(/\D/g, "");
      return digits ? `https://zalo.me/${digits}` : "https://zalo.me/";
    }
    if (kind === "wifi") {
      const esc = (s: string) => s.replace(/([\\;,:"])/g, "\\$1");
      return `WIFI:T:WPA;S:${esc(wifiSsid)};P:${esc(wifiPass)};;`;
    }
    return textVal.trim() || "KhungHình.app";
  })();

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const base = await QRCode.toDataURL(payload, {
          width: 1024,
          margin: 2,
          errorCorrectionLevel: logoUrl ? "H" : "M",
          color: { dark: fg, light: bg },
        });
        if (!logoUrl) {
          if (alive) setQrDataUrl(base);
          return;
        }
        const [qrImg, logoImg] = await Promise.all([
          new Promise<HTMLImageElement>((res, rej) => {
            const i = new Image();
            i.onload = () => res(i);
            i.onerror = rej;
            i.src = base;
          }),
          new Promise<HTMLImageElement>((res, rej) => {
            const i = new Image();
            i.onload = () => res(i);
            i.onerror = rej;
            i.src = logoUrl;
          }),
        ]);
        const cv = document.createElement("canvas");
        cv.width = 1024;
        cv.height = 1024;
        const ctx = cv.getContext("2d")!;
        ctx.drawImage(qrImg, 0, 0, 1024, 1024);
        const box = 210;
        const x = (1024 - box) / 2;
        ctx.fillStyle = bg;
        ctx.beginPath();
        ctx.roundRect(x - 14, x - 14, box + 28, box + 28, 32);
        ctx.fill();
        ctx.drawImage(logoImg, x, x, box, box);
        if (alive) setQrDataUrl(cv.toDataURL("image/png"));
      } catch {}
    })();
    return () => {
      alive = false;
    };
  }, [payload, fg, bg, logoUrl]);

  function download() {
    if (!qrDataUrl) return;
    const a = document.createElement("a");
    a.href = qrDataUrl;
    a.download = `qr-code-${Date.now()}.png`;
    a.click();
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-[-0.025em] text-ink sm:text-3xl">Tạo mã QR sắc nét miễn phí</h1>
        <p className="mt-1.5 text-sm text-ink-2">
          Tạo mã QR độ phân giải cao 1024×1024px cho đường link, Zalo, Wi-Fi hoặc văn bản — chèn logo thương hiệu ở giữa, không hết hạn, không quảng cáo.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-4 rounded-3xl border border-line bg-white p-5 shadow-soft sm:p-6">
          <Field label="Loại mã QR">
            <Segmented<QrKind>
              className="w-full"
              value={kind}
              onChange={setKind}
              options={[
                { value: "url", label: "Link / Website" },
                { value: "zalo", label: "Zalo / SĐT" },
                { value: "wifi", label: "Wi-Fi" },
                { value: "text", label: "Văn bản" },
              ]}
            />
          </Field>

          {kind === "url" && (
            <Field label="Đường dẫn (URL)">
              <Input value={urlVal} onChange={(e) => setUrlVal(e.target.value)} placeholder="https://su-kien.khunghinh.app" />
            </Field>
          )}
          {kind === "zalo" && (
            <Field label="Số điện thoại Zalo" hint="Tự động tạo link https://zalo.me/<SĐT>">
              <Input value={zaloPhone} onChange={(e) => setZaloPhone(e.target.value)} placeholder="0901234567" className="font-mono" />
            </Field>
          )}
          {kind === "wifi" && (
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Tên Wi-Fi (SSID)">
                <Input value={wifiSsid} onChange={(e) => setWifiSsid(e.target.value)} placeholder="VD: Event_VIP_5G" />
              </Field>
              <Field label="Mật khẩu Wi-Fi">
                <Input value={wifiPass} onChange={(e) => setWifiPass(e.target.value)} placeholder="Nhập mật khẩu" />
              </Field>
            </div>
          )}
          {kind === "text" && (
            <Field label="Nội dung văn bản">
              <Textarea rows={3} value={textVal} onChange={(e) => setTextVal(e.target.value)} placeholder="Nhập lời nhắn hoặc thông tin..." />
            </Field>
          )}

          <div className="grid grid-cols-2 gap-3 pt-1">
            <Field label="Màu mã QR">
              <div className="flex items-center gap-2 rounded-xl border border-line p-1.5">
                <input type="color" value={fg} onChange={(e) => setFg(e.target.value)} className="h-7 w-9 shrink-0" />
                <span className="font-mono text-xs text-ink-3">{fg}</span>
              </div>
            </Field>
            <Field label="Màu nền">
              <div className="flex items-center gap-2 rounded-xl border border-line p-1.5">
                <input type="color" value={bg} onChange={(e) => setBg(e.target.value)} className="h-7 w-9 shrink-0" />
                <span className="font-mono text-xs text-ink-3">{bg}</span>
              </div>
            </Field>
          </div>

          <Field label="Logo ở giữa mã QR (tuỳ chọn)">
            <div className="flex items-center gap-2">
              <Button variant="secondary" size="sm" onClick={() => logoRef.current?.click()}>
                <ImageUp className="size-3.5" /> {logoUrl ? "Đổi logo" : "Chèn logo"}
              </Button>
              {logoUrl && (
                <Button variant="ghost" size="sm" onClick={() => setLogoUrl(null)}>
                  <X className="size-3.5" /> Xoá logo
                </Button>
              )}
              <input
                ref={logoRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = "";
                  if (f) setLogoUrl(URL.createObjectURL(f));
                }}
              />
            </div>
          </Field>
        </div>

        <div className="flex flex-col items-center justify-between gap-4 rounded-3xl border border-line bg-white p-6 text-center shadow-soft">
          <div className="flex items-center gap-2 text-sm font-semibold text-ink">
            <QrCode className="size-4 text-brand" /> Xem trước mã QR (1024px)
          </div>
          {qrDataUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={qrDataUrl} alt="QR Code" className="w-60 max-w-full rounded-2xl border border-line shadow-sm" />
          ) : (
            <div className="shimmer size-60 rounded-2xl bg-stone-100" />
          )}
          <Button className="w-full" size="lg" disabled={!qrDataUrl} onClick={download}>
            <Download className="size-4" /> Tải mã QR (PNG)
          </Button>
        </div>
      </div>
    </div>
  );
}
