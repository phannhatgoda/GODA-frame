"use client";
import { useState } from "react";
import { CheckCircle2, Cloud, Database, ExternalLink, HardDrive, Save, ShieldCheck, XCircle, Zap } from "lucide-react";
import { api, Badge, Button, cx, Field, Input, Switch, useToast } from "../ui";
import type { R2PublicConfig } from "@/lib/r2";

export function StorageManager({
  initial,
  stats,
  canEdit,
}: {
  initial: R2PublicConfig;
  stats: { totalFiles: number; totalBytes: number; r2Files: number; pgBytes: number };
  canEdit: boolean;
}) {
  const toast = useToast();
  const [cfg, setCfg] = useState(initial);
  const [secret, setSecret] = useState("");
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testRes, setTestRes] = useState<{ ok: boolean; message: string } | null>(null);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await api<{ config: R2PublicConfig }>("/api/admin/storage", {
        method: "PUT",
        json: {
          enabled: cfg.enabled,
          accountId: cfg.accountId,
          endpoint: cfg.endpoint,
          bucket: cfg.bucket,
          accessKeyId: cfg.accessKeyId,
          secretAccessKey: secret || undefined,
          publicUrl: cfg.publicUrl,
          prefix: cfg.prefix,
        },
      });
      setCfg(res.config);
      setSecret("");
      toast(res.config.enabled ? "Đã lưu & kích hoạt lưu trữ Cloudflare R2!" : "Đã lưu cấu hình (đang dùng Postgres mặc định).");
    } catch (err) {
      toast((err as Error).message, "bad");
    } finally {
      setSaving(false);
    }
  }

  async function test() {
    setTesting(true);
    try {
      const res = await api<{ ok: boolean; message: string }>("/api/admin/storage", { method: "POST" });
      setTestRes(res);
      toast(res.message, res.ok ? "ok" : "bad");
    } catch (err) {
      const msg = (err as Error).message;
      setTestRes({ ok: false, message: msg });
      toast(msg, "bad");
    } finally {
      setTesting(false);
    }
  }

  const fmtMb = (b: number) => `${(b / 1024 / 1024).toFixed(2)} MB`;

  return (
    <div className="grid gap-5 lg:grid-cols-[1.2fr_0.8fr]">
      {/* Left: Cloudflare R2 Configuration Form */}
      <form onSubmit={save} className="space-y-4 rounded-2xl border border-line bg-white p-5 shadow-soft">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line-subtle pb-4">
          <div className="flex items-center gap-3">
            <span className="grid size-10 place-items-center rounded-xl bg-amber-50 text-amber-700 ring-1 ring-inset ring-amber-200/70">
              <Cloud className="size-5" />
            </span>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-semibold text-ink">Cloudflare R2 Object Storage</h2>
                <Badge tone={cfg.enabled ? "ok" : "neutral"}>{cfg.enabled ? "Đang bật R2" : "Đang dùng Postgres"}</Badge>
              </div>
              <p className="text-xs text-ink-3">10 GB miễn phí/tháng · Không tính phí băng thông (Egress = $0)</p>
            </div>
          </div>
          {canEdit && (
            <label className="flex items-center gap-2 text-xs font-medium text-ink">
              <span>Lưu file mới lên R2</span>
              <Switch checked={cfg.enabled} onChange={(v) => setCfg((x) => ({ ...x, enabled: v }))} />
            </label>
          )}
        </div>

        <div className="grid gap-3.5 sm:grid-cols-2">
          <Field label="Cloudflare Account ID" hint="Lấy ở góc phải trang R2 Dashboard">
            <Input
              value={cfg.accountId}
              onChange={(e) => setCfg((x) => ({ ...x, accountId: e.target.value }))}
              placeholder="a1b2c3d4e5f6..."
              className="h-10 font-mono text-sm"
              disabled={!canEdit}
            />
          </Field>
          <Field label="Tên Bucket R2" hint="VD: goda-frame-assets">
            <Input
              value={cfg.bucket}
              onChange={(e) => setCfg((x) => ({ ...x, bucket: e.target.value }))}
              placeholder="goda-frame"
              className="h-10 font-mono text-sm"
              disabled={!canEdit}
            />
          </Field>
          <Field label="R2 Access Key ID">
            <Input
              value={cfg.accessKeyId}
              onChange={(e) => setCfg((x) => ({ ...x, accessKeyId: e.target.value }))}
              placeholder="9f8e7d6c..."
              className="h-10 font-mono text-sm"
              disabled={!canEdit}
            />
          </Field>
          <Field
            label="R2 Secret Access Key"
            hint={cfg.hasSecret ? `Đã lưu (${cfg.secretHint}) — bỏ trống nếu không đổi` : "Mã hoá AES-256 một chiều"}
          >
            <Input
              type="password"
              value={secret}
              onChange={(e) => setSecret(e.target.value)}
              placeholder={cfg.hasSecret ? "•••••••• (đã lưu)" : "Dán Secret Access Key"}
              className="h-10 font-mono text-sm"
              disabled={!canEdit}
              autoComplete="off"
            />
          </Field>
          <Field label="Public CDN URL (tuỳ chọn)" hint="VD: https://cdn.goda.media hoặc https://pub-xxx.r2.dev. Bỏ trống = tự phục vụ qua /api/files">
            <Input
              value={cfg.publicUrl}
              onChange={(e) => setCfg((x) => ({ ...x, publicUrl: e.target.value }))}
              placeholder="https://cdn.tenmiencuaban.vn"
              className="h-10 font-mono text-sm"
              disabled={!canEdit}
            />
          </Field>
          <Field label="Thư mục gốc (Prefix)" hint="Mặc định: uploads/">
            <Input
              value={cfg.prefix}
              onChange={(e) => setCfg((x) => ({ ...x, prefix: e.target.value }))}
              placeholder="uploads/"
              className="h-10 font-mono text-sm"
              disabled={!canEdit}
            />
          </Field>
        </div>

        {testRes && (
          <div
            className={cx(
              "flex items-center gap-2 rounded-xl px-3.5 py-2.5 text-xs font-medium",
              testRes.ok ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-700",
            )}
          >
            {testRes.ok ? <CheckCircle2 className="size-4 shrink-0" /> : <XCircle className="size-4 shrink-0" />}
            <span>{testRes.message}</span>
          </div>
        )}

        {canEdit && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line-subtle pt-4">
            <Button type="button" variant="secondary" onClick={test} loading={testing} disabled={!cfg.bucket || !cfg.accessKeyId}>
              <Zap className="size-4 text-brand" /> Kiểm tra kết nối R2
            </Button>
            <Button type="submit" loading={saving}>
              <Save className="size-4" /> Lưu cấu hình
            </Button>
          </div>
        )}
      </form>

      {/* Right: Storage Health & Quick Guide */}
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-2xl border border-line bg-white p-4 shadow-soft">
            <div className="flex items-center gap-1.5 text-xs text-ink-3"><HardDrive className="size-3.5" /> Tổng tệp đã tải</div>
            <div className="mt-1.5 text-2xl font-bold tabular-nums text-ink">{stats.totalFiles.toLocaleString("vi-VN")}</div>
            <div className="mt-0.5 text-xs text-ink-3">Tổng dung lượng: {fmtMb(stats.totalBytes)}</div>
          </div>
          <div className="rounded-2xl border border-line bg-white p-4 shadow-soft">
            <div className="flex items-center gap-1.5 text-xs text-ink-3"><Database className="size-3.5" /> Đang nằm ở Postgres</div>
            <div className="mt-1.5 text-2xl font-bold tabular-nums text-ink">{fmtMb(stats.pgBytes)}</div>
            <div className="mt-0.5 text-xs text-ink-3">Đã chuyển sang R2: {stats.r2Files} tệp</div>
          </div>
        </div>

        <div className="rounded-2xl border border-line bg-white p-5 shadow-soft">
          <div className="flex items-center justify-between gap-2">
            <h3 className="flex items-center gap-1.5 text-sm font-semibold text-ink">
              <ShieldCheck className="size-4 text-ok" /> Hướng dẫn lấy khoá R2 (2 phút)
            </h3>
            <a
              href="https://dash.cloudflare.com/?to=/:account/r2/overview"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs font-medium text-brand hover:underline"
            >
              Mở Cloudflare R2 <ExternalLink className="size-3" />
            </a>
          </div>
          <ol className="mt-3 space-y-2 text-xs leading-relaxed text-ink-2">
            <li><b>1.</b> Vào Cloudflare Dashboard → <b>R2 Object Storage</b> → <b>Create bucket</b> (VD: `goda-frame`).</li>
            <li><b>2.</b> Ở trang tổng quan R2, bấm <b>Manage R2 API Tokens</b> → <b>Create API Token</b> với quyền <b>Object Read &amp; Write</b>.</li>
            <li><b>3.</b> Dán <b>Account ID</b>, <b>Access Key ID</b> và <b>Secret Access Key</b> sang form bên trái, bấm <b>Lưu cấu hình</b> rồi bấm <b>Kiểm tra kết nối R2</b>.</li>
            <li><b>4.</b> Mọi file cũ trong Postgres vẫn hiển thị bình thường; toàn bộ file mới tải lên sẽ tự động lưu trực tiếp lên Cloudflare R2.</li>
          </ol>
        </div>
      </div>
    </div>
  );
}
