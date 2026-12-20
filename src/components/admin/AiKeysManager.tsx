"use client";
import { useMemo, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Bot,
  Check,
  CheckCircle2,
  ExternalLink,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  Users,
  XCircle,
  Zap,
} from "lucide-react";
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
    name: "Groq (Miễn phí · Siêu nhanh)",
    badge: "Groq",
    defaultModel: "llama-3.3-70b-versatile",
    defaultBase: "https://api.groq.com/openai/v1",
    vision: false,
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

function ModelPickerList({
  models,
  selected,
  onSelect,
}: {
  models: string[];
  selected: string;
  onSelect: (m: string) => void;
}) {
  const [q, setQ] = useState("");
  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return models;
    return models.filter((m) => m.toLowerCase().includes(s));
  }, [models, q]);

  return (
    <div className="mt-2 rounded-xl border border-line bg-white p-2 shadow-soft">
      <div className="relative">
        <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-ink-3" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={`Tìm trong ${models.length} model khả dụng…`}
          className="h-8 w-full rounded-lg border border-line bg-canvas pl-8 pr-3 text-xs text-ink outline-none focus:border-brand focus:bg-white"
        />
      </div>
      <div className="mt-1.5 max-h-44 space-y-0.5 overflow-y-auto">
        {filtered.length === 0 ? (
          <div className="py-3 text-center text-xs text-ink-3">Không tìm thấy model phù hợp</div>
        ) : (
          filtered.map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => onSelect(m)}
              className={cx(
                "flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left font-mono text-xs transition",
                selected === m ? "bg-brand-50 font-semibold text-brand" : "text-ink-2 hover:bg-canvas hover:text-ink",
              )}
            >
              <span className="truncate">{m}</span>
              {selected === m && <Check className="size-3.5 shrink-0" />}
            </button>
          ))
        )}
      </div>
    </div>
  );
}

export interface SimpleUser {
  id: string;
  name: string;
  email: string;
  role: string;
}

function UserScopePicker({
  users,
  selected,
  onChange,
}: {
  users: SimpleUser[];
  selected: string[];
  onChange: (ids: string[]) => void;
}) {
  const [q, setQ] = useState("");
  const isDedicated = selected.length > 0;
  const [mode, setMode] = useState<"all" | "users">(isDedicated ? "users" : "all");

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return users;
    return users.filter((u) => u.name.toLowerCase().includes(s) || u.email.toLowerCase().includes(s));
  }, [users, q]);

  function toggleUser(id: string) {
    if (selected.includes(id)) onChange(selected.filter((x) => x !== id));
    else onChange([...selected, id]);
  }

  return (
    <div className="space-y-2.5 rounded-xl border border-line bg-canvas p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold text-ink">Phạm vi sử dụng khoá AI</span>
        <div className="inline-flex rounded-lg border border-line bg-white p-0.5 text-[11px] font-medium">
          <button
            type="button"
            onClick={() => {
              setMode("all");
              onChange([]);
            }}
            className={cx("cursor-pointer rounded-md px-2.5 py-1 transition", mode === "all" ? "bg-ink text-white" : "text-ink-2 hover:text-ink")}
          >
            Tất cả người dùng
          </button>
          <button
            type="button"
            onClick={() => setMode("users")}
            className={cx("cursor-pointer rounded-md px-2.5 py-1 transition", mode === "users" ? "bg-ink text-white" : "text-ink-2 hover:text-ink")}
          >
            Cấp riêng ({selected.length})
          </button>
        </div>
      </div>

      {mode === "all" ? (
        <p className="text-[11px] text-ink-3">Mọi người dùng trên hệ thống đều tự động dùng chung khoá này mà không cần tự gắn API Key.</p>
      ) : (
        <div className="space-y-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-ink-3" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Tìm người dùng theo tên hoặc email..."
              className="h-8 w-full rounded-lg border border-line bg-white pl-8 pr-2.5 text-xs outline-none focus:border-brand"
            />
          </div>
          <div className="max-h-36 space-y-1 overflow-y-auto rounded-lg border border-line bg-white p-1.5">
            {filtered.map((u) => {
              const checked = selected.includes(u.id);
              return (
                <label
                  key={u.id}
                  className={cx(
                    "flex cursor-pointer items-center justify-between gap-2 rounded-md px-2 py-1.5 text-xs transition",
                    checked ? "bg-brand-50 text-ink" : "hover:bg-canvas",
                  )}
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <input type="checkbox" checked={checked} onChange={() => toggleUser(u.id)} className="size-3.5 rounded" />
                    <span className="truncate font-medium">{u.name}</span>
                    <span className="truncate text-[11px] text-ink-3">{u.email}</span>
                  </span>
                </label>
              );
            })}
            {filtered.length === 0 && <div className="py-2 text-center text-[11px] text-ink-3">Không tìm thấy người dùng</div>}
          </div>
          <p className="text-[11px] text-ink-3">
            Chỉ những người dùng được tích chọn mới dùng khoá này (ưu tiên cao hơn khoá dùng chung).
          </p>
        </div>
      )}
    </div>
  );
}

export function AiKeysManager({
  initial,
  users = [],
  envProviders,
  canEdit,
}: {
  initial: AiKeyPublic[];
  users?: SimpleUser[];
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
  const [addUserIds, setAddUserIds] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  // Live model discovery for Add Form
  const [addModels, setAddModels] = useState<string[] | null>(null);
  const [fetchingAddModels, setFetchingAddModels] = useState(false);

  // Per-row state (test, inline model switcher, inline user scope)
  const [busyId, setBusyId] = useState<string | null>(null);
  const [testResults, setTestResults] = useState<Record<string, { ok: boolean; message: string }>>({});
  const [editingRowId, setEditingRowId] = useState<string | null>(null);
  const [scopeRowId, setScopeRowId] = useState<string | null>(null);
  const [scopeDraft, setScopeDraft] = useState<string[]>([]);
  const [rowModels, setRowModels] = useState<Record<string, string[]>>({});
  const [fetchingRowId, setFetchingRowId] = useState<string | null>(null);
  const [rowModelDraft, setRowModelDraft] = useState("");
  const userMap = useMemo(() => new Map(users.map((u) => [u.id, u])), [users]);

  function onSelectKind(next: AiKeyKind) {
    setKind(next);
    setModel(KIND_INFO[next].defaultModel);
    setBaseUrl(KIND_INFO[next].defaultBase);
    setVision(KIND_INFO[next].vision);
    setAddModels(null);
  }

  async function fetchAddFormModels() {
    if (keyInput.trim().length < 6) {
      toast("Hãy dán API Key trước rồi bấm Lấy danh sách model", "bad");
      return;
    }
    setFetchingAddModels(true);
    try {
      const res = await api<{ models: string[] }>("/api/admin/ai-keys/models", {
        method: "POST",
        json: { kind, key: keyInput, baseUrl },
      });
      setAddModels(res.models);
      if (res.models.length > 0 && !res.models.includes(model)) {
        setModel(res.models[0]);
      }
      toast(`Đã tải ${res.models.length} model khả dụng từ tài khoản của bạn!`);
    } catch (err) {
      toast((err as Error).message, "bad");
    } finally {
      setFetchingAddModels(false);
    }
  }

  async function openRowModelPicker(item: AiKeyPublic) {
    if (editingRowId === item.id) {
      setEditingRowId(null);
      return;
    }
    setEditingRowId(item.id);
    setRowModelDraft(item.model);
    if (!rowModels[item.id]) {
      setFetchingRowId(item.id);
      try {
        const res = await api<{ models: string[] }>("/api/admin/ai-keys/models", {
          method: "POST",
          json: { id: item.id },
        });
        setRowModels((m) => ({ ...m, [item.id]: res.models }));
      } catch (err) {
        toast((err as Error).message, "bad");
      } finally {
        setFetchingRowId(null);
      }
    }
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
          json: { kind, label: lbl, key: lines[i], baseUrl, model, vision, userIds: addUserIds },
        });
        latest = res.items;
      }
      setItems(latest);
      setKeyInput("");
      setLabel("");
      setAddUserIds([]);
      setAddModels(null);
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
      if (patch.model) {
        setEditingRowId(null);
        setTestResults((m) => {
          const copy = { ...m };
          delete copy[id];
          return copy;
        });
        toast(`Đã đổi sang model ${String(patch.model)} — bấm Kiểm tra để xác nhận!`);
      }
      if (Array.isArray(patch.userIds)) {
        setScopeRowId(null);
        toast(patch.userIds.length ? `Đã cấp riêng khoá cho ${patch.userIds.length} người dùng` : "Đã chuyển khoá sang dùng chung toàn hệ thống");
      }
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
      toast(res.message, res.ok ? "ok" : "bad");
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
              Hệ thống thử từ khoá #1 → #2 → #3… Nếu khoá đầu hết hạn mức miễn phí hoặc lỗi mạng, tự động chuyển sang khoá kế tiếp. Bấm <b>Đổi model</b> để lấy danh sách model thật từ nhà cung cấp.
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
              <p className="mt-1 text-xs text-ink-3">Thêm khoá Google Gemini hoặc Groq miễn phí ở cột bên phải để kích hoạt AI.</p>
            </div>
          ) : (
            <ul className="space-y-3">
              {items.map((item, idx) => {
                const tr = testResults[item.id];
                const busy = busyId === item.id;
                const editing = editingRowId === item.id;
                const availModels = rowModels[item.id];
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
                        {item.vision && <Badge tone="ok">Đọc ảnh</Badge>}
                        {item.userIds && item.userIds.length > 0 ? (
                          <Badge tone="brand">
                            Riêng: {userMap.get(item.userIds[0])?.name || "1 user"}
                            {item.userIds.length > 1 ? ` (+${item.userIds.length - 1})` : ""}
                          </Badge>
                        ) : (
                          <Badge tone="blue">Dùng chung</Badge>
                        )}
                      </div>

                      {canEdit && (
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Switch checked={item.enabled} disabled={busy} onChange={(v) => patchKey(item.id, { enabled: v })} />
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => {
                              if (scopeRowId === item.id) {
                                setScopeRowId(null);
                              } else {
                                setScopeRowId(item.id);
                                setScopeDraft(item.userIds || []);
                              }
                            }}
                          >
                            <Users className="size-3.5" /> Phân quyền
                          </Button>
                          <Button variant="secondary" size="sm" onClick={() => openRowModelPicker(item)} loading={fetchingRowId === item.id}>
                            <SlidersHorizontal className="size-3.5" /> Đổi model
                          </Button>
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

                    {/* Inline user scope editor */}
                    {scopeRowId === item.id && (
                      <div className="mt-3 space-y-2.5 rounded-xl border border-line bg-white p-3">
                        <UserScopePicker users={users} selected={scopeDraft} onChange={setScopeDraft} />
                        <div className="flex justify-end gap-2">
                          <Button variant="ghost" size="sm" onClick={() => setScopeRowId(null)}>Huỷ</Button>
                          <Button size="sm" loading={busy} onClick={() => patchKey(item.id, { userIds: scopeDraft })}>Lưu phân quyền</Button>
                        </div>
                      </div>
                    )}

                    {/* Inline searchable model switcher for existing key */}
                    {editing && (
                      <div className="mt-3 rounded-xl border border-line bg-white p-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <Input
                            value={rowModelDraft}
                            onChange={(e) => setRowModelDraft(e.target.value)}
                            placeholder="Nhập hoặc chọn model bên dưới"
                            className="h-9 flex-1 font-mono text-xs"
                          />
                          <Button size="sm" loading={busy} onClick={() => patchKey(item.id, { model: rowModelDraft })}>
                            Lưu model
                          </Button>
                        </div>
                        {availModels && availModels.length > 0 && (
                          <ModelPickerList
                            models={availModels}
                            selected={rowModelDraft}
                            onSelect={(m) => {
                              setRowModelDraft(m);
                              void patchKey(item.id, { model: m });
                            }}
                          />
                        )}
                      </div>
                    )}

                    {tr && (
                      <div
                        className={cx(
                          "mt-2.5 flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium",
                          tr.ok ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-700",
                        )}
                      >
                        {tr.ok ? <CheckCircle2 className="size-4 shrink-0" /> : <XCircle className="size-4 shrink-0" />}
                        <span className="break-all">{tr.message}</span>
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
          <form onSubmit={addKeys} className="space-y-4 rounded-2xl border border-[#E7E4DE] bg-white p-5 shadow-soft">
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

            <div className="grid gap-3.5 sm:grid-cols-2">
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

            <Field
              label="API Key (dán 1 hoặc nhiều khoá, mỗi khoá 1 dòng)"
              hint="Dán khoá trước rồi bấm Lấy danh sách model để chọn đúng model tài khoản có quyền dùng."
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

            <div>
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <span className="text-[13px] font-medium text-ink-2">Model</span>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  loading={fetchingAddModels}
                  disabled={keyInput.trim().length < 6}
                  onClick={fetchAddFormModels}
                >
                  <RefreshCw className="size-3.5 text-brand" /> Lấy danh sách model
                </Button>
              </div>
              <Input value={model} onChange={(e) => setModel(e.target.value)} className="font-mono text-sm" />
              {addModels && addModels.length > 0 && (
                <ModelPickerList models={addModels} selected={model} onSelect={setModel} />
              )}
            </div>

            {kind !== "huggingface" && (
              <div className="flex items-center justify-between rounded-xl border border-line bg-canvas px-3.5 py-2.5">
                <div>
                  <div className="text-xs font-semibold text-ink">Hỗ trợ đọc ảnh (Vision)</div>
                  <div className="text-[11px] text-ink-3">Bật nếu model hỗ trợ đọc ảnh (VD: Gemini 2.5 Flash, GPT-4o, Llama Vision)</div>
                </div>
                <Switch checked={vision} onChange={setVision} />
              </div>
            )}

            <UserScopePicker users={users} selected={addUserIds} onChange={setAddUserIds} />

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
