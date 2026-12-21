"use client";
import { useEffect, useState } from "react";
import { BarChart3, Check, Code2, Copy, ExternalLink, Globe } from "lucide-react";
import { api, Switch, useToast } from "./ui";

export function PublicReportToggle({
  campaignId,
  slug,
  initialEnabled,
  showEmbed = false,
  baseUrl,
}: {
  campaignId: string;
  slug: string;
  initialEnabled: boolean;
  showEmbed?: boolean;
  baseUrl?: string;
}) {
  const toast = useToast();
  const [enabled, setEnabled] = useState(initialEnabled);
  const [busy, setBusy] = useState(false);
  const [origin, setOrigin] = useState("");
  const [copied, setCopied] = useState<string | null>(null);

  useEffect(() => {
    setOrigin(location.origin);
  }, []);

  const base = (baseUrl || origin || "https://frame.goda.media").replace(/\/$/, "");
  const reportUrl = `${base}/r/${slug}`;
  const embedSnippet = `<iframe src="${base}/embed/${slug}?src=embed" width="100%" height="720" style="border:0;border-radius:16px" allow="camera; clipboard-write" loading="lazy"></iframe>`;

  async function toggle(next: boolean) {
    setBusy(true);
    setEnabled(next);
    try {
      await api(`/api/campaigns/${campaignId}`, { method: "PATCH", json: { publicStats: next } });
      toast(next ? "Đã bật công khai báo cáo đo lường" : "Đã tắt công khai báo cáo");
    } catch (e) {
      setEnabled(!next);
      toast((e as Error).message, "bad");
    } finally {
      setBusy(false);
    }
  }

  function copy(key: string, text: string) {
    navigator.clipboard.writeText(text);
    setCopied(key);
    toast("Đã sao chép");
    setTimeout(() => setCopied((k) => (k === key ? null : k)), 1800);
  }

  return (
    <div className="space-y-3 rounded-2xl border border-line bg-white p-4 shadow-soft sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand">
            <Globe className="size-4" />
          </span>
          <div>
            <div className="flex items-center gap-2 text-sm font-semibold text-ink">
              <span>Công khai báo cáo đo lường</span>
              {enabled && (
                <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
                  Đang công khai
                </span>
              )}
            </div>
            <p className="mt-0.5 text-xs text-ink-3">
              Cho phép khách hàng, đối tác hoặc ban lãnh đạo xem dashboard hiệu quả theo thời gian thực qua đường link riêng (ẩn dữ liệu cá nhân nhạy cảm).
            </p>
          </div>
        </div>
        <Switch checked={enabled} disabled={busy} onChange={toggle} />
      </div>

      {enabled && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-line bg-canvas/70 px-3 py-2">
          <BarChart3 className="size-4 shrink-0 text-brand" />
          <code className="min-w-0 flex-1 truncate text-xs text-ink">{reportUrl}</code>
          <button
            type="button"
            onClick={() => copy("report", reportUrl)}
            className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg border border-line bg-white px-2.5 text-xs font-medium text-ink transition hover:bg-surface-2"
          >
            {copied === "report" ? <Check className="size-3.5 text-ok" /> : <Copy className="size-3.5" />}
            Sao chép
          </button>
          <a
            href={reportUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-8 items-center gap-1 rounded-lg bg-ink px-2.5 text-xs font-medium text-white transition hover:bg-ink-2"
          >
            Xem báo cáo <ExternalLink className="size-3" />
          </a>
        </div>
      )}

      {showEmbed && (
        <div className="border-t border-line-subtle pt-3">
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink">
              <Code2 className="size-3.5 text-brand" /> Mã nhúng trực tiếp vào Website / Landing Page / Trang chủ
            </span>
            <button
              type="button"
              onClick={() => copy("embed", embedSnippet)}
              className="inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-brand hover:underline"
            >
              {copied === "embed" ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
              Sao chép mã nhúng
            </button>
          </div>
          <pre className="overflow-x-auto rounded-xl bg-stone-900 p-3 font-mono text-[11px] leading-relaxed text-stone-100">
            <code>{embedSnippet}</code>
          </pre>
        </div>
      )}
    </div>
  );
}
