"use client";
import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Check, Copy, Download, Link2, QrCode } from "lucide-react";
import { Button, Field, Input } from "../ui";

const CHANNEL_PRESETS = [
  { label: "Facebook", source: "facebook", medium: "social" },
  { label: "Zalo", source: "zalo", medium: "chat" },
  { label: "QR Standee", source: "qr_standee", medium: "offline" },
  { label: "Email", source: "email", medium: "newsletter" },
  { label: "TikTok", source: "tiktok", medium: "video" },
  { label: "LinkedIn", source: "linkedin", medium: "social" },
] as const;

export function UtmBuilderTool() {
  const [baseUrl, setBaseUrl] = useState("https://khunghinh.app");
  const [source, setSource] = useState("facebook");
  const [medium, setMedium] = useState("social");
  const [campaign, setCampaign] = useState("su-kien-2026");
  const [content, setContent] = useState("");
  const [copied, setCopied] = useState(false);
  const [qrUrl, setQrUrl] = useState("");

  const finalUrl = (() => {
    const raw = baseUrl.trim();
    if (!raw) return "";
    try {
      const u = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
      if (source.trim()) u.searchParams.set("utm_source", source.trim());
      if (medium.trim()) u.searchParams.set("utm_medium", medium.trim());
      if (campaign.trim()) u.searchParams.set("utm_campaign", campaign.trim());
      if (content.trim()) u.searchParams.set("utm_content", content.trim());
      return u.toString();
    } catch {
      return raw;
    }
  })();

  useEffect(() => {
    if (!finalUrl) return;
    QRCode.toDataURL(finalUrl, { width: 800, margin: 2, color: { dark: "#0C0A09", light: "#FFFFFF" } })
      .then(setQrUrl)
      .catch(() => {});
  }, [finalUrl]);

  async function copy() {
    if (!finalUrl) return;
    await navigator.clipboard.writeText(finalUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-[-0.025em] text-ink sm:text-3xl">Tạo Link UTM & Mã QR đo lường chiến dịch</h1>
        <p className="mt-1.5 text-sm text-ink-2">
          Dành cho nhân sự truyền thông, sự kiện và marketing: gắn nhãn nguồn Facebook, Zalo, Email, QR Standee để đo lường chính xác lượt truy cập và hiệu quả từng kênh.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
        <div className="space-y-4 rounded-3xl border border-line bg-white p-5 shadow-soft sm:p-6">
          <Field label="Đường dẫn gốc (URL sự kiện / landing page)">
            <Input value={baseUrl} onChange={(e) => setBaseUrl(e.target.value)} placeholder="https://su-kien.khunghinh.app" />
          </Field>

          <div>
            <div className="mb-1.5 text-xs font-medium text-ink-2">Chọn nhanh kênh phổ biến</div>
            <div className="flex flex-wrap gap-1.5">
              {CHANNEL_PRESETS.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => {
                    setSource(p.source);
                    setMedium(p.medium);
                  }}
                  className={`cursor-pointer rounded-full border px-3 py-1 text-xs font-medium transition ${
                    source === p.source
                      ? "border-brand bg-brand text-white"
                      : "border-line bg-canvas text-ink-2 hover:text-ink"
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Nguồn (utm_source)" hint="VD: facebook, zalo, qr_standee">
              <Input value={source} onChange={(e) => setSource(e.target.value)} className="h-10 font-mono text-xs" />
            </Field>
            <Field label="Kênh (utm_medium)" hint="VD: social, chat, offline, email">
              <Input value={medium} onChange={(e) => setMedium(e.target.value)} className="h-10 font-mono text-xs" />
            </Field>
            <Field label="Tên chiến dịch (utm_campaign)" hint="VD: yep-2026, kickoff-q1">
              <Input value={campaign} onChange={(e) => setCampaign(e.target.value)} className="h-10 font-mono text-xs" />
            </Field>
            <Field label="Vị trí / Nội dung (utm_content)" hint="Tuỳ chọn (VD: banner-top, post-1)">
              <Input value={content} onChange={(e) => setContent(e.target.value)} className="h-10 font-mono text-xs" />
            </Field>
          </div>

          <div className="rounded-2xl border border-line bg-canvas p-3.5">
            <div className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-ink">
              <Link2 className="size-3.5 text-brand" /> Đường dẫn UTM hoàn chỉnh
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <code className="min-w-0 flex-1 break-all rounded-xl border border-line bg-white px-3 py-2 text-xs text-ink">
                {finalUrl}
              </code>
              <Button size="sm" onClick={copy}>
                {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
                {copied ? "Đã chép" : "Sao chép"}
              </Button>
            </div>
          </div>
        </div>

        <div className="flex flex-col items-center justify-between gap-4 rounded-3xl border border-line bg-white p-6 text-center shadow-soft">
          <div className="flex items-center gap-2 text-sm font-semibold text-ink">
            <QrCode className="size-4 text-brand" /> Mã QR của link UTM
          </div>
          {qrUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={qrUrl} alt="UTM QR Code" className="w-52 max-w-full rounded-2xl border border-line shadow-sm" />
          ) : (
            <div className="shimmer size-52 rounded-2xl bg-stone-100" />
          )}
          <a
            href={qrUrl}
            download={`qr-${source || "utm"}.png`}
            className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-ink px-4 text-sm font-semibold text-white transition hover:bg-brand"
          >
            <Download className="size-4" /> Tải mã QR (PNG)
          </a>
        </div>
      </div>
    </div>
  );
}
