"use client";
import { useState } from "react";
import { Mail, Save, Send } from "lucide-react";
import { api, Button, Field, Input, Segmented, Switch, useToast } from "../ui";
import type { MailConfigPublic, MailProvider } from "@/lib/mailer";

export function SystemMailCard({ initial, canEdit }: { initial: MailConfigPublic; canEdit: boolean }) {
  const toast = useToast();
  const [cfg, setCfg] = useState(initial);
  const [smtpPass, setSmtpPass] = useState("");
  const [resendKey, setResendKey] = useState("");
  const [saving, setSaving] = useState(false);
  const [testTo, setTestTo] = useState("");
  const [testing, setTesting] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const saved = await api<MailConfigPublic>("/api/admin/mail", {
        method: "PUT",
        json: {
          enabled: cfg.enabled,
          provider: cfg.provider,
          fromName: cfg.fromName,
          fromEmail: cfg.fromEmail,
          smtpHost: cfg.smtpHost,
          smtpPort: Number(cfg.smtpPort) || 587,
          smtpSecure: cfg.smtpSecure,
          smtpUser: cfg.smtpUser,
          smtpPass: smtpPass || undefined,
          resendKey: resendKey || undefined,
        },
      });
      setCfg(saved);
      setSmtpPass("");
      setResendKey("");
      toast("Đã lưu cấu hình Email mặc định của hệ thống!");
    } catch (err) {
      toast((err as Error).message, "bad");
    } finally {
      setSaving(false);
    }
  }

  async function sendTest() {
    if (!testTo.trim()) {
      toast("Nhập địa chỉ email nhận thử trước", "bad");
      return;
    }
    setTesting(true);
    try {
      const r = await api<{ message: string }>("/api/admin/mail", { method: "POST", json: { to: testTo.trim() } });
      toast(r.message);
    } catch (err) {
      toast((err as Error).message, "bad");
    } finally {
      setTesting(false);
    }
  }

  return (
    <form onSubmit={save} className="mb-6 space-y-4 rounded-2xl border border-line bg-white p-5 shadow-soft">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-xl bg-blue-50 text-blue-700">
            <Mail className="size-4" />
          </span>
          <div>
            <div className="flex items-center gap-2 text-base font-semibold text-ink">
              <span>Cấu hình Email hệ thống (Mặc định dùng chung)</span>
              {cfg.enabled && <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700">Đang bật</span>}
            </div>
            <p className="text-xs text-ink-3">
              Dùng làm máy chủ gửi thiệp tự động mặc định khi người dùng không tự cấu hình SMTP/Resend riêng.
            </p>
          </div>
        </div>
        <Switch checked={cfg.enabled} disabled={!canEdit} onChange={(v) => setCfg((c) => ({ ...c, enabled: v }))} />
      </div>

      <Segmented<MailProvider>
        value={cfg.provider}
        onChange={(v) => canEdit && setCfg((c) => ({ ...c, provider: v }))}
        options={[
          { value: "smtp", label: "SMTP (Gmail / Mail công ty)" },
          { value: "resend", label: "Resend API (3.000 mail/tháng miễn phí)" },
        ]}
      />

      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Tên người gửi (From Name)">
          <Input disabled={!canEdit} value={cfg.fromName} onChange={(e) => setCfg((c) => ({ ...c, fromName: e.target.value }))} placeholder="GODA.Frame" />
        </Field>
        <Field label="Email người gửi (From Email)">
          <Input disabled={!canEdit} value={cfg.fromEmail} onChange={(e) => setCfg((c) => ({ ...c, fromEmail: e.target.value }))} placeholder="noreply@goda.media" />
        </Field>
      </div>

      {cfg.provider === "smtp" ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="SMTP Host">
            <Input disabled={!canEdit} value={cfg.smtpHost} onChange={(e) => setCfg((c) => ({ ...c, smtpHost: e.target.value }))} placeholder="smtp.gmail.com" className="font-mono text-xs" />
          </Field>
          <Field label="Cổng (Port)">
            <Input disabled={!canEdit} type="number" value={cfg.smtpPort} onChange={(e) => setCfg((c) => ({ ...c, smtpPort: Number(e.target.value) || 587 }))} className="font-mono text-xs" />
          </Field>
          <Field label="Tài khoản SMTP">
            <Input disabled={!canEdit} value={cfg.smtpUser} onChange={(e) => setCfg((c) => ({ ...c, smtpUser: e.target.value }))} placeholder="you@gmail.com" className="font-mono text-xs" />
          </Field>
          <Field label="Mật khẩu ứng dụng" hint={cfg.hasSmtpPass ? `Đã lưu (${cfg.smtpPassHint})` : "Gmail App Password"}>
            <Input disabled={!canEdit} type="password" value={smtpPass} onChange={(e) => setSmtpPass(e.target.value)} placeholder={cfg.hasSmtpPass ? "••••••••" : "xxxx xxxx xxxx xxxx"} autoComplete="new-password" className="font-mono text-xs" />
          </Field>
        </div>
      ) : (
        <Field label="Resend API Key" hint={cfg.hasResendKey ? `Đã lưu (${cfg.resendKeyHint}) — bỏ trống nếu không đổi` : "Lấy tại resend.com/api-keys"}>
          <Input disabled={!canEdit} type="password" value={resendKey} onChange={(e) => setResendKey(e.target.value)} placeholder={cfg.hasResendKey ? "••••••••" : "re_..."} autoComplete="new-password" className="font-mono text-xs" />
        </Field>
      )}

      {canEdit && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line-subtle pt-3">
          <div className="flex flex-1 items-center gap-2">
            <Input value={testTo} onChange={(e) => setTestTo(e.target.value)} placeholder="Nhập email để gửi thử..." className="h-9 max-w-xs text-xs" />
            <Button type="button" variant="secondary" size="sm" loading={testing} onClick={() => void sendTest()}>
              <Send className="size-3.5" /> Gửi thử
            </Button>
          </div>
          <Button type="submit" size="sm" loading={saving}>
            <Save className="size-3.5" /> Lưu cấu hình Email
          </Button>
        </div>
      )}
    </form>
  );
}
