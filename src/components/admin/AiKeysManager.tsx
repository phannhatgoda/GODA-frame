"use client";
import { useState } from "react";
import { ArrowDown, ArrowUp, Bot, CheckCircle2, ExternalLink, Plus, ShieldCheck, Trash2, XCircle, Zap } from "lucide-react";
import { api, Badge, Button, cx, Field, Input, Select, Switch, Textarea, useToast } from "../ui";
import type { AiKeyKind, AiKeyPublic } from "@/lib/aiKeys";

const KIND_INFO: Record<
  AiKeyKind,
  { name: string; badge: string; defaultModel: string; defaultBase: string; vision: boolean; placeholder: string; link?: string; linkLabel?: string }
> = {
  gemini: {
    name: "Google Gemini (Miễn phí · Vision + Text + Vẽ ảnh)",
    badge: "Gemini",
    defaultModel: "gemini-2.5-flash",
    defaultBase: "",
    vision: true,
    placeholder: "AIzaSy... (có thể dán nhiều khoá, mỗi khoá 1 dòng)",
    link: "https://aistudio.google.com/apikey",
    linkLabel: "Lấy key Gemini miễn phí",
  },
  groq: {
    name: "Groq (Miễn phí · Siêu nhanh · Vision & Text)",
    badge: "Groq",
    defaultModel: "meta-llama/llama-4-scout-17b-16e-instruct",
    defaultBase: "https://api.groq.com/openai/v1",
    vision: true,
    placeholder: "gsk_... (có thể dán nhiều khoá, mỗi khoá 1 dòng)",
    link: "https://console.groq.com/keys",
    linkLabel: "Lấy key Groq miễn phí",
  },
  openai: {
    name: "Chuẩn OpenAI (OpenRouter, Stali.vn, DeepSeek, GPT…)",
    badge: "OpenAI API",
    defaultModel: "gpt-4o-mini",
    defaultBase: "https://openrouter.ai/api/v1",
    vision: true,
    placeholder: "sk-...",
  },
  huggingface: {
    name: "Hugging Face (Tạo ảnh AI FLUX miễn phí)",
    badge: "Hugging Face",
    defaultModel: "black-forest-labs/FLUX.1-schnell",
    defaultBase: "",
    vision: false,
    placeholder: "hf_...",
    link: "https://huggingface.co/settings/tokens",
    linkLabel: "Lấy token HF miễn phí",
  },
  anthropic: {
    name: "Anthropic Claude (Chính hãng)",
    badge: "Claude",
    defaultModel: "claude-sonnet-4-5",
    defaultBase: "",
    vision: true,
    placeholder: "sk-ant-...",
  },
};

export function AiKeysManager({
  initial,
  envProviders,
  canEdit,
}: {
  initial: AiKeyPublic[];
  envProviders: string[];
  canEdit: boolean;
}) {
  const toast = useToast();
  const [items, setItems] = useState<AiKeyPublic[]>(initial);
  const [kind, setKind] = useState<AiKeyKind>("gemini");
  const [label, setLabel] = useState("");
  const [keyInput, setKeyInput] = useState("");
  const [model, setModel] = useState(KIND_INFO.gemini.defaultModel);
  const [baseUrl, setBaseUrl] = useState(KIND_INFO.gemini.defaultBase);
  const [vision, setVision] = useState(true);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [testResults, setTestResults] = useState<Record<string, { ok: boolean; message: string }>>({});

  function onSelectKind(next: AiKeyKind) {
    setKind(next);
    setModel(KIND_INFO[next].defaultModel);
    setBaseUrl(KIND_INFO[next].defaultBase);
    setVision(KIND_INFO[next].vision);
  }

  async function addKeys(e: React.FormEvent) {
    e.preventDefault();
    const lines = keyInput
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter((s) => s.length >= 6);
    if (!lines.length) {
      toast("Hãy dán ít nhất 1 khoá API hợp lệ", "bad");
      return;
    }
    setSaving(true);
    try {
      let latest = items;
      for (let i = 0; i < lines.length; i++) {
        const lbl = lines.length > 1 && label.trim() ? `${label.trim()} #${i + 1}` : label.trim();
        const res = await api<{ items: AiKeyPublic[] }>("/api/admin/ai-keys", {
          method: "POST",
          json: { kind, label: lbl, key: lines[i], baseUrl, model, vision },
        });
        latest = res.items;
      }
      setItems(latest);
      setKeyInput("");
      setLabel("");
      toast(`Đã thêm ${lines.length} khoá ${KIND_INFO[kind].badge} và kích hoạt ngay!`);
    } catch (err) {
      toast((err as Error).message, "bad");
    } finally {
      setSaving(false);
    }
  }

  async function patchKey(id: string, patch: Record<string, unknown>) {
    setBusyId(id);
    try {
      const res = await api<{ items: AiKeyPublic[] }>(`/api/admin/ai-keys/${id}`, {
        method: "PATCH",
        json: patch,
      });
      setItems(res.items);
    } catch (err) {
      toast((err as Error).message, "bad");
    } finally {
      setBusyId(null);
    }
  }

  async function removeKey(item: AiKeyPublic) {
    if (!confirm(`Xoá khoá "${item.label}" (${item.hint})?`)) return;
    setBusyId(item.id);
    try {
      const res = await api<{ items: AiKeyPublic[] }>(`/api/admin/ai-keys/${item.id}`, { method: "DELETE" });
      setItems(res.items);
      toast("Đã xoá khoá AI");
    } catch (err) {
      toast((err as Error).message, "bad");
    } finally {
      setBusyId(null);
    }
  }

  async function runTest(id: string) {
    setBusyId(id);
    try {
      const res = await api<{ ok: boolean; message: string }>(`/api/admin/ai-keys/${id}`, { method: "POST" });
      setTestResults((m) => ({ ...m, [id]: res }));
      toast(res.ok ? res.message : res.message, res.ok ? "ok" : "bad");
    } catch (err) {
      const msg = (err as Error).message;
      setTestResults((m) => ({ ...m, [id]: { ok: false, message: msg } }));
      toast(msg, "bad");
    } finally {
      setBusyId(null);
    }
  }

  const info = KIND_INFO[kind];

  return (
    <div className="space-y-4">
      {/* Priority overview */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E7E4DE] bg-white p-4 shadow-soft">
        <div className="flex items-start gap-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-amber-50 text-[#945016] ring-1 ring-inset ring-amber-200/70">
            <ShieldCheck className="size-4" />
          </span>
          <div>
            <div className="text-sm font-semibold text-ink">Chạy nhiều khoá theo thứ tự ưu tiên · Tự động chuyển dự phòng</div>
            <p className="mt-0.5 text-xs leading-relaxed text-ink-3">
              Hệ thống thử từ khoá #1 → #2 → #3… Nếu khoá đầu hết hạn mức miễn phí hoặc lỗi mạng, tự động chuyển sang khoá kế tiếp. Mã hoá AES-256 trong DB, có hiệu lực ngay không cần chỉnh Vercel.
            </p>
          </div>
        </div>
        {envProviders.length > 0 && (
          <div className="flex items-center gap-1.5 text-xs text-ink-3">
            <span>Dự phòng Env:</span>
            {envProviders.map((e) => (
              <Badge key={e} tone="neutral">{e}</Badge>
            ))}
          </div>
        )}
      </div>

      {/* Single-screen 2-column split on desktop */}
      <div className="grid gap-5 lg:grid-cols-[1.15fr_0.85fr] lg:items-start">
      {/* Configured Keys List */}
      <section className="rounded-2xl border border-[#E7E4DE] bg-white p-5 shadow-soft">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-base font-semibold text-ink">Danh sách khoá đang cấu hình ({items.length})</h2>
          <span className="text-xs text-ink-3">Thứ tự từ trên xuống dưới = độ ưu tiên</span>
        </div>

        {items.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-line bg-canvas p-8 text-center">
            <Bot className="mx-auto size-8 text-ink-3" />
            <div className="mt-2 text-sm font-semibold text-ink">Chưa có khoá AI nào</div>
            <p className="mt-1 text-xs text-ink-3">Thêm khoá Google Gemini hoặc Groq miễn phí bên dưới để kích hoạt AI nhận diện vùng ảnh/chữ và tạo nội dung.</p>
          </div>
        ) : (
          <ul className="space-y-3">
            {items.map((item, idx) => {
              const tr = testResults[item.id];
              const busy = busyId === item.id;
              return (
                <li
                  key={item.id}
                  className={cx(
                    "rounded-2xl border p-4 transition",
                    item.enabled ? "border-line bg-canvas/50" : "border-line-subtle bg-canvas/30 opacity-65",
                  )}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="grid size-6 place-items-center rounded-full bg-ink text-[11px] font-bold text-white tabular-nums">
                        {idx + 1}
                      </span>
                      <span className="text-sm font-semibold text-ink">{item.label}</span>
                      <Badge tone="brand">{KIND_INFO[item.kind]?.badge || item.kind}</Badge>
                      <Badge tone="neutral">{item.hint}</Badge>
                      {item.vision && <Badge tone="ok">Đọc ảnh (Vision)</Badge>}
                    </div>

                    {canEdit && (
                      <div className="flex items-center gap-1.5">
                        <Switch checked={item.enabled} disabled={busy} onChange={(v) => patchKey(item.id, { enabled: v })} />
                        <Button variant="secondary" size="sm" loading={busy} onClick={() => runTest(item.id)}>
                          <Zap className="size-3.5 text-brand" /> Kiểm tra
                        </Button>
                        <button
                          type="button"
                          disabled={busy || idx === 0}
                          onClick={() => patchKey(item.id, { move: "up" })}
                          className="cursor-pointer rounded-lg border border-line bg-white p-1.5 text-ink-2 transition hover:text-ink disabled:opacity-35"
                          title="Tăng ưu tiên"
                        >
                          <ArrowUp className="size-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={busy || idx === items.length - 1}
                          onClick={() => patchKey(item.id, { move: "down" })}
                          className="cursor-pointer rounded-lg border border-line bg-white p-1.5 text-ink-2 transition hover:text-ink disabled:opacity-35"
                          title="Giảm ưu tiên"
                        >
                          <ArrowDown className="size-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => removeKey(item)}
                          className="cursor-pointer rounded-lg border border-red-200 bg-white p-1.5 text-bad transition hover:bg-red-50 disabled:opacity-35"
                          title="Xoá khoá"
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-3">
                    <span>Model: <b className="font-mono text-ink-2">{item.model}</b></span>
                    {item.baseUrl && <span className="truncate">Endpoint: <b className="font-mono text-ink-2">{item.baseUrl}</b></span>}
                  </div>

                  {tr && (
                    <div
                      className={cx(
                        "mt-2.5 flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium",
                        tr.ok ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-700",
                      )}
                    >
                      {tr.ok ? <CheckCircle2 className="size-4 shrink-0" /> : <XCircle className="size-4 shrink-0" />}
                      <span>{tr.message}</span>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Add new key form */}
      {canEdit && (
        <form onSubmit={addKeys} className="space-y-4 rounded-2xl border border-line bg-white p-5 shadow-soft">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-base font-semibold text-ink">
              <Plus className="size-4 text-brand" /> Thêm khoá AI mới
            </h2>
            {info.link && (
              <a
                href={info.link}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs font-medium text-brand hover:underline"
              >
                {info.linkLabel} <ExternalLink className="size-3" />
              </a>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Nhà cung cấp AI">
              <Select value={kind} onChange={(e) => onSelectKind(e.target.value as AiKeyKind)}>
                {(Object.keys(KIND_INFO) as AiKeyKind[]).map((k) => (
                  <option key={k} value={k}>{KIND_INFO[k].name}</option>
                ))}
              </Select>
            </Field>
            <Field label="Tên gợi nhớ (tuỳ chọn)">
              <Input value={label} onChange={(e) => setLabel(e.target.value)} placeholder={`VD: ${info.badge} chính`} />
            </Field>
          </div>

          {kind === "openai" && (
            <Field label="Base URL (chuẩn OpenAI)" hint="VD: https://openrouter.ai/api/v1 hoặc https://api.stali.vn/v1">
              <Input value={baseUrl} onChange={(e) => setBaseUrl(e.target.value)} required className="font-mono text-sm" />
            </Field>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Model" hint="Để mặc định nếu không chắc chắn">
              <Input value={model} onChange={(e) => setModel(e.target.value)} className="font-mono text-sm" />
            </Field>
            {kind !== "huggingface" && (
              <div className="flex items-center justify-between rounded-xl border border-line bg-canvas px-3.5 py-2.5 self-end">
                <div>
                  <div className="text-xs font-semibold text-ink">Hỗ trợ đọc ảnh (Vision)</div>
                  <div className="text-[11px] text-ink-3">Dùng cho AI quét vùng ảnh & tên</div>
                </div>
                <Switch checked={vision} onChange={setVision} />
              </div>
            )}
          </div>

          <Field
            label="API Key (có thể dán nhiều khoá, mỗi khoá 1 dòng để tự luân phiên)"
            hint="Khoá được mã hoá một chiều lên máy chủ và không bao giờ hiển thị lại nguyên văn."
          >
            <Textarea
              rows={2}
              value={keyInput}
              onChange={(e) => setKeyInput(e.target.value)}
              placeholder={info.placeholder}
              className="font-mono text-sm"
              spellCheck={false}
              autoComplete="off"
            />
          </Field>

          <div className="flex justify-end">
            <Button type="submit" loading={saving} disabled={keyInput.trim().length < 6}>
              <Plus className="size-4" /> Lưu & kích hoạt ngay
            </Button>
          </div>
        </form>
      )}
      </div>
    </div>
  );
}
