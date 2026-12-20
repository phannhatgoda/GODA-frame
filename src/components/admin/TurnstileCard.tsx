"use client";
import { useState } from "react";
import { ExternalLink, Save, ShieldCheck } from "lucide-react";
import { api, Button, Field, Input, Switch, useToast } from "../ui";
import type { TurnstilePublic } from "@/lib/turnstile";

export function TurnstileCard({ initial, canEdit }: { initial: TurnstilePublic; canEdit: boolean }) {
  const toast = useToast();
  const [enabled, setEnabled] = useState(initial.enabled);
  const [siteKey, setSiteKey] = useState(initial.siteKey);
  const [secretKey, setSecretKey] = useState("");
  const [hasSecret, setHasSecret] = useState(initial.hasSecret);
  const [secretHint, setSecretHint] = useState(initial.secretHint);
  const [saving, setSaving] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (enabled && (!siteKey.trim() || (!secretKey.trim() && !hasSecret))) {
      toast("Vui lòng nhập đủ Site Key và Secret Key của Cloudflare Turnstile", "bad");
      return;
    }
    setSaving(true);
    try {
      const res = await api<TurnstilePublic>("/api/admin/turnstile", {
        method: "PUT",
        json: { enabled, siteKey, secretKey: secretKey || undefined },
      });
      setEnabled(res.enabled);
      setSiteKey(res.siteKey);
      setHasSecret(res.hasSecret);
      setSecretHint(res.secretHint);
      setSecretKey("");
      toast(res.enabled ? "Đã bật bảo vệ chống bot Cloudflare Turnstile!" : "Đã lưu cấu hình chống bot");
    } catch (err) {
      toast((err as Error).message, "bad");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={save} className="mb-5 space-y-4 rounded-2xl border border-line bg-white p-5 shadow-soft">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-xl bg-emerald-50 text-emerald-700">
            <ShieldCheck className="size-4" />
          </span>
          <div>
            <div className="flex flex-wrap items-center gap-2 text-sm font-semibold text-ink">
              <span>Chống bot & spam đăng ký (Cloudflare Turnstile)</span>
              {enabled && (
                <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
                  Đang bảo vệ
                </span>
              )}
            </div>
            <p className="mt-0.5 text-xs text-ink-3">
              Tự động xác thực người thật không cần giải ô chữ phiền phức. Kết hợp sẵn Honeypot + giới hạn tốc độ chống spam & DDoS.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <a
            href="https://dash.cloudflare.com/?to=/:account/turnstile"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-xs font-medium text-brand hover:underline"
          >
            Lấy key miễn phí <ExternalLink className="size-3" />
          </a>
          <Switch checked={enabled} disabled={!canEdit} onChange={setEnabled} />
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Turnstile Site Key">
          <Input
            disabled={!canEdit}
            value={siteKey}
            onChange={(e) => setSiteKey(e.target.value)}
            placeholder="0x4AAAAAAA..."
            className="font-mono text-xs"
          />
        </Field>
        <Field
          label="Turnstile Secret Key"
          hint={hasSecret ? `Đã lưu (${secretHint}) — bỏ trống nếu không đổi` : "Mã hoá AES-256 trên máy chủ"}
        >
          <Input
            type="password"
            disabled={!canEdit}
            value={secretKey}
            onChange={(e) => setSecretKey(e.target.value)}
            placeholder={hasSecret ? "•••••••• (đã lưu)" : "0x4AAAAAAA..."}
            className="font-mono text-xs"
            autoComplete="new-password"
          />
        </Field>
      </div>

      {canEdit && (
        <div className="flex justify-end">
          <Button type="submit" size="sm" loading={saving}>
            <Save className="size-3.5" /> Lưu cấu hình chống bot
          </Button>
        </div>
      )}
    </form>
  );
}
