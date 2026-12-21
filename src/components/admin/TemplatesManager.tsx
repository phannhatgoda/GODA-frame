"use client";
import { useRef, useState } from "react";
import { ArrowDown, ArrowUp, ImageUp, Plus, RotateCcw, Save, Trash2 } from "lucide-react";
import { api, Badge, Button, Field, Input, Select, Switch, useToast } from "../ui";
import { DEFAULT_STARTER_TEMPLATES, type CommunityStarter } from "@/lib/communityStarters";
import { COMMUNITY_CATEGORIES, TEMPLATES, type CommunityCategory, type TemplateId } from "@/lib/types";

async function uploadArtwork(file: File): Promise<{ url: string; width: number; height: number }> {
  const fd = new FormData();
  fd.append("file", file);
  const res = await api<{ url: string }>("/api/upload", { method: "POST", body: fd });
  // Measure natural dimensions in browser
  const dims = await new Promise<{ width: number; height: number }>((resolve) => {
    const img = new Image();
    img.onload = () => resolve({ width: img.naturalWidth || 1080, height: img.naturalHeight || 1080 });
    img.onerror = () => resolve({ width: 1080, height: 1080 });
    img.src = URL.createObjectURL(file);
  });
  return { url: res.url, ...dims };
}

export function TemplatesManager({ initial }: { initial: CommunityStarter[] }) {
  const toast = useToast();
  const [items, setItems] = useState<CommunityStarter[]>(initial);
  const [savedJson, setSavedJson] = useState(() => JSON.stringify(initial));
  const [saving, setSaving] = useState(false);
  const [uploadingId, setUploadingId] = useState<string | null>(null);
  const addFileRef = useRef<HTMLInputElement>(null);

  const dirty = JSON.stringify(items) !== savedJson;

  function updateItem(id: string, patch: Partial<CommunityStarter>) {
    setItems((list) => list.map((x) => (x.id === id ? { ...x, ...patch } : x)));
  }

  function move(idx: number, delta: number) {
    const j = idx + delta;
    if (j < 0 || j >= items.length) return;
    const next = [...items];
    [next[idx], next[j]] = [next[j], next[idx]];
    setItems(next);
  }

  async function handleQuickAddUpload(file?: File) {
    if (!file) return;
    setUploadingId("__new__");
    try {
      const { url, width, height } = await uploadArtwork(file);
      const isInv = height > width * 1.1;
      const baseName = file.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ").trim() || "Mẫu thiết kế mới";
      const side = Math.round(Math.min(width, height) * 0.68);
      const item: CommunityStarter = {
        id: "tpl-" + Date.now().toString(36),
        title: baseName.slice(0, 100),
        type: isInv ? "invitation" : "avatar",
        category: isInv ? "thiep-moi" : "su-kien",
        badge: isInv ? "Thiệp mời" : "Frame mới",
        frameUrl: url,
        width,
        height,
        photoSlot: isInv
          ? { enabled: false, x: Math.round((width - side) / 2), y: Math.round(height * 0.22), w: side, h: side, shape: "circle", layer: "below" }
          : { enabled: true, x: Math.round((width - side) / 2), y: Math.round((height - side) / 2), w: side, h: side, shape: "circle", layer: "below" },
        hashtag: "",
        primary: "#FF5A1F",
        secondary: "#F5C542",
        background: "#FFF7F2",
        text: "#17120E",
        template: isInv ? "paper" : "aura",
        visible: true,
      };
      setItems((prev) => [item, ...prev]);
      toast("Đã tải file thiết kế lên — nhớ bấm 'Lưu kho mẫu' để áp dụng!");
    } catch (e) {
      toast((e as Error).message, "bad");
    } finally {
      setUploadingId(null);
    }
  }

  async function replaceImage(id: string, file?: File) {
    if (!file) return;
    setUploadingId(id);
    try {
      const { url, width, height } = await uploadArtwork(file);
      updateItem(id, { frameUrl: url, width, height });
      toast("Đã đổi ảnh thiết kế!");
    } catch (e) {
      toast((e as Error).message, "bad");
    } finally {
      setUploadingId(null);
    }
  }

  async function saveAll() {
    setSaving(true);
    try {
      const res = await api<{ items: CommunityStarter[] }>("/api/admin/templates", {
        method: "PUT",
        json: { items },
      });
      setItems(res.items);
      setSavedJson(JSON.stringify(res.items));
      toast("Đã lưu kho mẫu — cập nhật ngay trên Trang chủ, Cộng đồng và trang Tạo mới!");
    } catch (e) {
      toast((e as Error).message, "bad");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-white p-4 shadow-soft">
        <div>
          <div className="text-sm font-semibold text-ink">
            Kho mẫu thiết kế đồ hoạ ({items.filter((x) => x.visible).length}/{items.length} đang hiển thị)
          </div>
          <p className="mt-0.5 text-xs text-ink-3">
            Tải file PNG thiết kế từ Photoshop / Illustrator / Canva lên kho chung để người dùng bấm <b>Dùng mẫu này</b> tạo ngay chiến dịch.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={addFileRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="hidden"
            onChange={(e) => {
              handleQuickAddUpload(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
          <Button variant="secondary" size="sm" loading={uploadingId === "__new__"} onClick={() => addFileRef.current?.click()}>
            <Plus className="size-4" /> Tải lên thiết kế PNG mới
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              if (confirm(`Khôi phục ${DEFAULT_STARTER_TEMPLATES.length} mẫu đồ hoạ mặc định của hệ thống? (chưa lưu cho tới khi bấm Lưu)`)) {
                setItems(DEFAULT_STARTER_TEMPLATES);
              }
            }}
          >
            <RotateCcw className="size-3.5" /> {DEFAULT_STARTER_TEMPLATES.length} mẫu mặc định
          </Button>
          <Button size="sm" loading={saving} disabled={!dirty} onClick={saveAll}>
            <Save className="size-4" /> Lưu kho mẫu
          </Button>
        </div>
      </div>

      {items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line bg-white p-10 text-center text-sm text-ink-3">
          Kho mẫu đang trống (sẽ ẩn hoàn toàn khỏi trang Cộng đồng). Bấm <b>Tải lên thiết kế PNG mới</b> để thêm mẫu của bạn.
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {items.map((it, idx) => (
            <div key={it.id} className="rounded-2xl border border-line bg-white p-4 shadow-soft">
              <div className="flex items-start gap-4">
                <div className="w-28 shrink-0 space-y-2">
                  <div className="checker relative aspect-square overflow-hidden rounded-xl border border-line bg-white p-1">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={it.frameUrl} alt={it.title} className="size-full object-contain" />
                  </div>
                  <label className="flex h-7 w-full cursor-pointer items-center justify-center gap-1 rounded-lg border border-line bg-canvas text-[11px] font-medium text-ink-2 hover:text-ink">
                    <ImageUp className="size-3" /> {uploadingId === it.id ? "Đang tải..." : "Đổi ảnh"}
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="hidden"
                      onChange={(e) => {
                        replaceImage(it.id, e.target.files?.[0]);
                        e.target.value = "";
                      }}
                    />
                  </label>
                  <div className="text-center font-mono text-[10px] text-ink-3">
                    {it.width}×{it.height}
                  </div>
                </div>

                <div className="min-w-0 flex-1 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <Badge tone={it.visible ? "ok" : "neutral"}>{it.visible ? "Đang hiện" : "Đang ẩn"}</Badge>
                      <Switch checked={it.visible} onChange={(v) => updateItem(it.id, { visible: v })} />
                    </div>
                    <div className="flex items-center gap-1">
                      <button type="button" onClick={() => move(idx, -1)} disabled={idx === 0} className="rounded-lg p-1 text-ink-3 hover:bg-stone-100 disabled:opacity-30" title="Đưa lên">
                        <ArrowUp className="size-3.5" />
                      </button>
                      <button type="button" onClick={() => move(idx, 1)} disabled={idx === items.length - 1} className="rounded-lg p-1 text-ink-3 hover:bg-stone-100 disabled:opacity-30" title="Đưa xuống">
                        <ArrowDown className="size-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setItems((prev) => prev.filter((x) => x.id !== it.id))}
                        className="rounded-lg p-1 text-ink-3 hover:bg-red-50 hover:text-bad"
                        title="Xoá mẫu"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </div>
                  </div>

                  <Field label="Tên mẫu thiết kế">
                    <Input className="h-9 text-sm" value={it.title} onChange={(e) => updateItem(it.id, { title: e.target.value })} maxLength={120} />
                  </Field>

                  <div className="grid grid-cols-2 gap-2">
                    <Field label="Nhãn dịp / Sự kiện">
                      <Input className="h-8 text-xs" value={it.badge} onChange={(e) => updateItem(it.id, { badge: e.target.value })} maxLength={40} />
                    </Field>
                    <Field label="Loại">
                      <Select className="h-8 text-xs" value={it.type} onChange={(e) => updateItem(it.id, { type: e.target.value as "avatar" | "invitation" })}>
                        <option value="avatar">Frame Avatar</option>
                        <option value="invitation">Thiệp mời</option>
                      </Select>
                    </Field>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <Field label="Chủ đề">
                      <Select className="h-8 text-xs" value={it.category} onChange={(e) => updateItem(it.id, { category: e.target.value as CommunityCategory })}>
                        {COMMUNITY_CATEGORIES.map((c) => (
                          <option key={c.id} value={c.id}>{c.label}</option>
                        ))}
                      </Select>
                    </Field>
                    <Field label="Giao diện gợi ý">
                      <Select className="h-8 text-xs" value={it.template} onChange={(e) => updateItem(it.id, { template: e.target.value as TemplateId })}>
                        {(Object.keys(TEMPLATES) as TemplateId[]).map((tid) => (
                          <option key={tid} value={tid}>{TEMPLATES[tid].name}</option>
                        ))}
                      </Select>
                    </Field>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <Field label="Màu chủ đạo">
                      <div className="flex items-center gap-1.5 rounded-lg border border-line p-1">
                        <input type="color" value={it.primary} onChange={(e) => updateItem(it.id, { primary: e.target.value })} className="h-6 w-7 shrink-0" />
                        <span className="truncate font-mono text-[11px] text-ink-3">{it.primary}</span>
                      </div>
                    </Field>
                    <Field label="Hashtag gợi ý">
                      <Input className="h-8 text-xs" value={it.hashtag} onChange={(e) => updateItem(it.id, { hashtag: e.target.value })} placeholder="#SuKien2026" maxLength={120} />
                    </Field>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
