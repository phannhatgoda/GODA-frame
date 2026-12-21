"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Clock, DoorClosed, DoorOpen, Save, Sparkles } from "lucide-react";
import { api, Button, cx, Field, Input, Select, Switch, Textarea, useToast } from "../ui";
import type { AccessSettings, SignupMode } from "@/lib/site";
import type { PlanLite } from "./UsersTable";

export function SignupToggle({
  initial,
  plans,
  canEdit,
}: {
  initial: AccessSettings;
  plans: PlanLite[];
  canEdit: boolean;
}) {
  const [v, setV] = useState<AccessSettings>(initial);
  const [saving, setSaving] = useState(false);
  const toast = useToast();
  const router = useRouter();

  const dirty = JSON.stringify(v) !== JSON.stringify(initial);

  async function save(next: AccessSettings) {
    setSaving(true);
    try {
      const saved = await api<AccessSettings>("/api/admin/access", { method: "PUT", json: next });
      setV(saved);
      toast("Đã lưu cấu hình đăng ký & dùng thử");
      router.refresh();
    } catch (e) {
      toast((e as Error).message, "bad");
    } finally {
      setSaving(false);
    }
  }

  const mode = v.signupMode;
  const setMode = (m: SignupMode) => setV((cur) => ({ ...cur, signupMode: m, allowSignup: m !== "closed" }));

  return (
    <div
      className={cx(
        "mb-5 space-y-4 rounded-2xl border p-5 shadow-soft",
        mode === "closed" ? "border-amber-200 bg-amber-50/50" : "border-line bg-white",
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span
            className={cx(
              "grid size-10 shrink-0 place-items-center rounded-xl",
              mode === "open"
                ? "bg-green-50 text-ok"
                : mode === "approval"
                  ? "bg-blue-50 text-blue-700"
                  : "bg-amber-100 text-warn",
            )}
          >
            {mode === "open" ? (
              <DoorOpen className="size-5" />
            ) : mode === "approval" ? (
              <Clock className="size-5" />
            ) : (
              <DoorClosed className="size-5" />
            )}
          </span>
          <div>
            <div className="font-semibold text-ink">Chế độ đăng ký & Dùng thử tự động</div>
            <div className="text-xs text-ink-3">
              {mode === "open"
                ? "Ai cũng có thể tự đăng ký và vào dùng ngay."
                : mode === "approval"
                  ? "Người dùng đăng ký sẽ ở trạng thái Chờ duyệt — Admin duyệt tay mới đăng nhập được."
                  : "Đóng đăng ký tự do — chỉ quản trị viên tạo tài khoản."}
              {!canEdit && " · Chỉ Super Admin được thay đổi."}
            </div>
          </div>
        </div>
        {canEdit && (
          <Button size="sm" disabled={!dirty} loading={saving} onClick={() => save(v)}>
            <Save className="size-3.5" /> Lưu cấu hình
          </Button>
        )}
      </div>

      {/* 3-way signup mode cards */}
      <div className="grid gap-2.5 sm:grid-cols-3">
        {[
          { id: "closed" as const, icon: DoorClosed, title: "Đóng đăng ký", desc: "Chỉ Admin tạo tài khoản thủ công." },
          { id: "approval" as const, icon: Clock, title: "Mở · Duyệt tay", desc: "Khách đăng ký vào hàng chờ, Admin duyệt mới kích hoạt." },
          { id: "open" as const, icon: DoorOpen, title: "Mở · Vào ngay", desc: "Đăng ký xong tự động kích hoạt và vào Dashboard." },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            disabled={!canEdit}
            onClick={() => setMode(item.id)}
            className={cx(
              "cursor-pointer rounded-xl border p-3 text-left transition",
              mode === item.id
                ? "border-brand bg-brand-50/50 ring-1 ring-brand/25"
                : "border-line bg-canvas/50 hover:bg-white",
            )}
          >
            <div className="flex items-center gap-2 text-sm font-semibold text-ink">
              <item.icon className={cx("size-4", mode === item.id ? "text-brand" : "text-ink-3")} />
              {item.title}
            </div>
            <p className="mt-1 text-xs leading-relaxed text-ink-3">{item.desc}</p>
          </button>
        ))}
      </div>

      {/* Mode-specific message settings */}
      {mode === "closed" && canEdit && (
        <Field label="Thông báo hiển thị ở trang /register khi đang đóng">
          <Textarea
            rows={2}
            value={v.message}
            maxLength={300}
            onChange={(e) => setV({ ...v, message: e.target.value })}
            className="text-sm"
          />
        </Field>
      )}

      {mode === "approval" && canEdit && (
        <div className="grid gap-3 rounded-xl border border-line bg-canvas/50 p-3.5 sm:grid-cols-2">
          <Field label="Thông báo sau khi khách gửi đăng ký">
            <Textarea
              rows={2}
              value={v.pendingMessage}
              maxLength={400}
              onChange={(e) => setV({ ...v, pendingMessage: e.target.value })}
              className="text-sm"
            />
          </Field>
          <Field label="Link Zalo / liên hệ duyệt nhanh (tuỳ chọn)" hint="Hiện nút 'Liên hệ duyệt nhanh' sau khi khách đăng ký">
            <Input
              value={v.pendingContactUrl}
              maxLength={500}
              placeholder="https://zalo.me/0901234567"
              onChange={(e) => setV({ ...v, pendingContactUrl: e.target.value })}
            />
          </Field>
        </div>
      )}

      {/* Automatic Trial Config */}
      {mode !== "closed" && (
        <div className="rounded-xl border border-line bg-canvas/60 p-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-amber-100 text-amber-700">
                <Sparkles className="size-4" />
              </span>
              <div>
                <div className="text-sm font-semibold text-ink">Tặng gói dùng thử (Trial) tự động</div>
                <div className="text-xs text-ink-3">
                  {mode === "approval"
                    ? "Thời hạn dùng thử bắt đầu tính từ lúc Admin bấm Duyệt. Hết hạn tự động hạ về gói mặc định, vẫn giữ nguyên chiến dịch cũ."
                    : "Tự động kích hoạt gói dùng thử ngay khi đăng ký. Hết hạn tự hạ về gói mặc định, vẫn giữ nguyên chiến dịch cũ."}
                </div>
              </div>
            </div>
            <Switch
              checked={v.trialEnabled}
              disabled={!canEdit}
              onChange={(on) => setV((cur) => ({ ...cur, trialEnabled: on }))}
            />
          </div>

          {v.trialEnabled && (
            <div className="mt-3.5 grid gap-3 border-t border-line pt-3.5 sm:grid-cols-3">
              <Field label="Gói dùng thử">
                <Select
                  disabled={!canEdit}
                  value={v.trialPlan}
                  onChange={(e) => setV((cur) => ({ ...cur, trialPlan: e.target.value }))}
                >
                  {plans.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Số ngày dùng thử">
                <Input
                  type="number"
                  min={1}
                  max={365}
                  disabled={!canEdit}
                  value={v.trialDays}
                  onChange={(e) => setV((cur) => ({ ...cur, trialDays: Math.max(1, Math.min(365, Number(e.target.value) || 7)) }))}
                />
              </Field>
              <Field label="Gói sau khi hết hạn">
                <Select
                  disabled={!canEdit}
                  value={v.fallbackPlan}
                  onChange={(e) => setV((cur) => ({ ...cur, fallbackPlan: e.target.value }))}
                >
                  {plans.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
