"use client";
import { useState } from "react";
import { Crown, ExternalLink, Save, Sparkles } from "lucide-react";
import { api, Button, cx, Field, Input, Textarea, useToast } from "../ui";
import type { UpgradeSettings } from "@/lib/siteTypes";

export function UpgradeConfigCard({ initial, canEdit }: { initial: UpgradeSettings; canEdit: boolean }) {
  const toast = useToast();
  const [cfg, setCfg] = useState<UpgradeSettings>(initial);
  const [saving, setSaving] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await api("/api/admin/upgrade", { method: "PUT", json: cfg });
      toast("Đã lưu cấu hình nút Nâng cấp gói!");
    } catch (err) {
      toast((err as Error).message, "bad");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={save} className="mb-6 space-y-4 rounded-2xl border border-line bg-white p-5 shadow-soft">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className="grid size-9 place-items-center rounded-xl bg-amber-50 text-amber-700">
            <Crown className="size-4" />
          </span>
          <div>
            <h2 className="text-base font-semibold text-ink">Hành vi khi người dùng bấm Nâng cấp gói</h2>
            <p className="text-xs text-ink-3">Tuỳ chọn cho khách tự động chuyển gói ngay hoặc mở link liên hệ Zalo / thanh toán.</p>
          </div>
        </div>
        {canEdit && (
          <Button type="submit" size="sm" loading={saving}>
            <Save className="size-3.5" /> Lưu cấu hình
          </Button>
        )}
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <button
          type="button"
          disabled={!canEdit}
          onClick={() => setCfg((c) => ({ ...c, mode: "contact" }))}
          className={cx(
            "cursor-pointer rounded-xl border p-3.5 text-left transition",
            cfg.mode === "contact" ? "border-brand bg-brand-50/45 ring-1 ring-brand/25" : "border-line bg-canvas/50 hover:bg-white",
          )}
        >
          <div className="flex items-center gap-2 text-sm font-semibold text-ink">
            <ExternalLink className="size-4 text-brand" /> Liên hệ nâng cấp (Zalo / Link tuỳ chỉnh)
          </div>
          <p className="mt-1 text-xs text-ink-3">Khi bấm nâng cấp sẽ mở link Zalo OA, Zalo cá nhân, Messenger hoặc trang thanh toán của bạn.</p>
        </button>

        <button
          type="button"
          disabled={!canEdit}
          onClick={() => setCfg((c) => ({ ...c, mode: "auto" }))}
          className={cx(
            "cursor-pointer rounded-xl border p-3.5 text-left transition",
            cfg.mode === "auto" ? "border-brand bg-brand-50/45 ring-1 ring-brand/25" : "border-line bg-canvas/50 hover:bg-white",
          )}
        >
          <div className="flex items-center gap-2 text-sm font-semibold text-ink">
            <Sparkles className="size-4 text-brand" /> Tự động nâng cấp ngay
          </div>
          <p className="mt-1 text-xs text-ink-3">Người dùng bấm chọn gói mong muốn là hệ thống tự động nâng cấp tài khoản ngay lập tức.</p>
        </button>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Nhãn nút nâng cấp">
          <Input
            disabled={!canEdit}
            value={cfg.buttonLabel}
            onChange={(e) => setCfg((c) => ({ ...c, buttonLabel: e.target.value }))}
            placeholder="VD: Liên hệ nâng cấp qua Zalo"
            maxLength={50}
          />
        </Field>
        {cfg.mode === "contact" && (
          <Field label="Đường dẫn Zalo / Thanh toán" hint="VD: https://zalo.me/0901234567">
            <Input
              disabled={!canEdit}
              value={cfg.contactUrl}
              onChange={(e) => setCfg((c) => ({ ...c, contactUrl: e.target.value }))}
              placeholder="https://zalo.me/..."
              maxLength={500}
            />
          </Field>
        )}
      </div>

      <Field label="Ghi chú hiển thị trong bảng gói">
        <Textarea
          rows={2}
          disabled={!canEdit}
          value={cfg.note}
          onChange={(e) => setCfg((c) => ({ ...c, note: e.target.value }))}
          placeholder="Liên hệ đội ngũ GODA qua Zalo để được kích hoạt trong 5 phút..."
          maxLength={240}
        />
      </Field>
    </form>
  );
}
