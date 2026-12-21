"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import JSZip from "jszip";
import {
  Check,
  CheckCircle2,
  Copy,
  Download,
  FileSpreadsheet,
  Loader2,
  Mail,
  PenLine,
  Plus,
  RefreshCw,
  Save,
  Send,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Upload,
  Users,
  Webhook,
  X,
  XCircle,
} from "lucide-react";
import { api, Badge, Button, cx, Field, Input, Segmented, Select, Switch, Textarea, useToast } from "../ui";
import { emptyPhoto, loadImage, render, type PhotoState } from "@/lib/client/render";
import type { CampaignPublic, FrameConfig } from "@/lib/types";
import type { CampaignAutomation, CampaignGuest, GuestOverrides } from "@/lib/guests";
import type { MailConfigPublic, MailProvider } from "@/lib/mailer";

type Tab = "guests" | "import" | "webhook" | "mail";

interface InspectResult {
  headers: string[];
  totalRows: number;
  sampleRows: Record<string, string>[];
  rows: Record<string, string>[];
  aiMapping: CampaignAutomation["mapping"];
  aiNote: string;
}

function makeScaledConfig(cfg: FrameConfig, fontScale = 1): FrameConfig {
  if (!fontScale || fontScale === 1) return cfg;
  return {
    ...cfg,
    texts: cfg.texts.map((t) => ({ ...t, fontSize: Math.round(t.fontSize * fontScale) })),
  };
}

async function renderGuestToBlob(
  campaign: CampaignPublic,
  guest: CampaignGuest,
  frameImg: HTMLImageElement | null,
  overrides?: GuestOverrides,
): Promise<Blob> {
  const ov = overrides ?? guest.overrides ?? {};
  const cfg = makeScaledConfig(campaign.config, ov.fontScale || 1);
  const cv = document.createElement("canvas");
  cv.width = cfg.width;
  cv.height = cfg.height;
  const ctx = cv.getContext("2d")!;

  const photo: PhotoState = emptyPhoto();
  if (cfg.photo.enabled && guest.photo_url) {
    try {
      const src = guest.photo_url.startsWith("/") || guest.photo_url.startsWith("data:")
        ? guest.photo_url
        : `/api/proxy-image?url=${encodeURIComponent(guest.photo_url)}`;
      const img = await loadImage(src);
      photo.img = img;
      photo.natW = img.naturalWidth || img.width;
      photo.natH = img.naturalHeight || img.height;
      photo.scale = ov.scale ?? 1;
      photo.dx = ov.dx ?? 0;
      photo.dy = ov.dy ?? 0;
      photo.rotate = ov.rotate ?? 0;
    } catch {
      // Proceed without portrait if URL unreachable
    }
  }

  const values: Record<string, string> = { ...guest.fields };
  if (cfg.texts[0] && !values[cfg.texts[0].id] && guest.name) {
    values[cfg.texts[0].id] = guest.name;
  }

  render(ctx, cfg, { frame: frameImg, photo, values });

  const mime = cfg.format === "jpg" ? "image/jpeg" : "image/png";
  return await new Promise<Blob>((resolve, reject) =>
    cv.toBlob((b) => (b ? resolve(b) : reject(new Error("Không xuất được ảnh"))), mime, 0.92),
  );
}

async function uploadCardBlob(blob: Blob, filename: string): Promise<string> {
  const fd = new FormData();
  fd.append("file", blob, filename);
  const res = await api<{ url: string }>("/api/upload", { method: "POST", body: fd });
  return res.url;
}

export function GuestsAutomationStudio({
  campaign,
  appUrl,
  initialGuests,
  initialAutomation,
  initialCampaignMail,
  systemMailEnabled,
}: {
  campaign: CampaignPublic;
  appUrl: string;
  initialGuests: CampaignGuest[];
  initialAutomation: CampaignAutomation;
  initialCampaignMail: MailConfigPublic;
  systemMailEnabled: boolean;
}) {
  const toast = useToast();
  const [tab, setTab] = useState<Tab>("guests");
  const [guests, setGuests] = useState<CampaignGuest[]>(initialGuests);
  const [auto, setAuto] = useState<CampaignAutomation>(initialAutomation);
  const [mail, setMail] = useState<MailConfigPublic>(initialCampaignMail);
  const [smtpPass, setSmtpPass] = useState("");
  const [resendKey, setResendKey] = useState("");

  // Batch render & email progress
  const [batchProgress, setBatchProgress] = useState<{ done: number; total: number; label: string } | null>(null);
  const [zipping, setZipping] = useState(false);
  const [busyGuestId, setBusyGuestId] = useState<string | null>(null);

  // Import & AI Column Mapping
  const [sheetUrl, setSheetUrl] = useState(initialAutomation.sheetUrl || "");
  const [inspecting, setInspecting] = useState(false);
  const [inspected, setInspected] = useState<InspectResult | null>(null);
  const [mappingDraft, setMappingDraft] = useState<CampaignAutomation["mapping"]>(initialAutomation.mapping);
  const [importSource, setImportSource] = useState<"sheet" | "csv">("sheet");
  const [importing, setImporting] = useState(false);

  // Add manual guest modal
  const [addOpen, setAddOpen] = useState(false);
  const [addName, setAddName] = useState("");
  const [addEmail, setAddEmail] = useState("");
  const [addPhoto, setAddPhoto] = useState("");
  const [addFields, setAddFields] = useState<Record<string, string>>({});
  const [adding, setAdding] = useState(false);

  // Per-guest editor modal
  const [editingGuest, setEditingGuest] = useState<CampaignGuest | null>(null);

  // Mail & Automation save state
  const [savingSettings, setSavingSettings] = useState(false);
  const [testTo, setTestTo] = useState("");
  const [testingMail, setTestingMail] = useState(false);

  const frameImgRef = useRef<HTMLImageElement | null>(null);
  async function ensureFrameImg() {
    if (!campaign.config.frameUrl) return null;
    if (!frameImgRef.current) {
      frameImgRef.current = await loadImage(campaign.config.frameUrl);
    }
    return frameImgRef.current;
  }

  const stats = useMemo(() => {
    let rendered = 0;
    let emailed = 0;
    let failed = 0;
    for (const g of guests) {
      if (g.card_url) rendered++;
      if (g.status === "emailed") emailed++;
      if (g.status === "failed") failed++;
    }
    return { total: guests.length, rendered, emailed, failed };
  }, [guests]);

  /* ---------------- Batch Render All Pending Cards (0% Vercel CPU!) ---------------- */
  async function renderBatch(onlyPending: boolean) {
    const targets = onlyPending ? guests.filter((g) => !g.card_url) : guests;
    if (targets.length === 0) {
      toast(onlyPending ? "Tất cả khách mời đều đã có thiệp!" : "Chưa có khách mời nào trong danh sách");
      return;
    }
    const frameImg = await ensureFrameImg().catch(() => null);
    setBatchProgress({ done: 0, total: targets.length, label: "Đang tạo thiệp bằng trình duyệt..." });
    let okCount = 0;
    for (let i = 0; i < targets.length; i++) {
      const g = targets[i];
      setBatchProgress({ done: i, total: targets.length, label: `Đang tạo thiệp (${i + 1}/${targets.length}): ${g.name}` });
      try {
        const blob = await renderGuestToBlob(campaign, g, frameImg);
        const ext = campaign.config.format === "jpg" ? "jpg" : "png";
        const cardUrl = await uploadCardBlob(blob, `guest-${g.id}.${ext}`);
        const res = await api<{ guest: CampaignGuest }>(`/api/campaigns/${campaign.id}/guests/${g.id}`, {
          method: "PATCH",
          json: { cardUrl, status: g.status === "emailed" ? "emailed" : "rendered" },
        });
        if (res.guest) {
          setGuests((prev) => prev.map((x) => (x.id === g.id ? res.guest : x)));
          okCount++;
        }
      } catch (e) {
        console.warn("Batch render failed for", g.name, e);
      }
    }
    setBatchProgress(null);
    toast(`Đã tạo thành công ${okCount}/${targets.length} thiệp!`);
  }

  /* ---------------- Batch Email All Rendered (Not Yet Emailed) ---------------- */
  async function emailBatch() {
    const targets = guests.filter((g) => g.email && g.card_url && g.status !== "emailed");
    if (targets.length === 0) {
      toast("Không có khách nào cần gửi email (cần có địa chỉ Email và đã tạo ảnh thiệp)", "bad");
      return;
    }
    if (!confirm(`Gửi email kèm thiệp cho ${targets.length} khách mời?`)) return;
    setBatchProgress({ done: 0, total: targets.length, label: "Đang gửi email..." });
    let sent = 0;
    for (let i = 0; i < targets.length; i++) {
      const g = targets[i];
      setBatchProgress({ done: i, total: targets.length, label: `Đang gửi mail (${i + 1}/${targets.length}): ${g.email}` });
      try {
        const res = await api<{ guest: CampaignGuest }>(`/api/campaigns/${campaign.id}/guests/${g.id}`, { method: "POST" });
        if (res.guest) {
          setGuests((prev) => prev.map((x) => (x.id === g.id ? res.guest : x)));
          sent++;
        }
      } catch (e) {
        setGuests((prev) =>
          prev.map((x) => (x.id === g.id ? { ...x, status: "failed", email_error: (e as Error).message } : x)),
        );
      }
    }
    setBatchProgress(null);
    toast(`Đã gửi thành công ${sent}/${targets.length} email!`);
  }

  /* ---------------- Download All Cards as Single .ZIP ---------------- */
  async function downloadAllZip() {
    const ready = guests.filter((g) => g.card_url);
    if (ready.length === 0) {
      toast("Chưa có thiệp nào được tạo — hãy bấm Tạo thiệp hàng loạt trước", "bad");
      return;
    }
    setZipping(true);
    try {
      const zip = new JSZip();
      const ext = campaign.config.format === "jpg" ? "jpg" : "png";
      for (let i = 0; i < ready.length; i++) {
        const g = ready[i];
        try {
          const fetchUrl = g.card_url.startsWith("/") ? g.card_url : `/api/proxy-image?url=${encodeURIComponent(g.card_url)}`;
          const res = await fetch(fetchUrl);
          if (!res.ok) continue;
          const buf = await res.arrayBuffer();
          const safeName = (g.name || `khach-${i + 1}`)
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .replace(/[^a-zA-Z0-9\s-]/g, "")
            .trim()
            .replace(/\s+/g, "-")
            .slice(0, 48);
          zip.file(`${String(i + 1).padStart(3, "0")}-${safeName || g.id}.${ext}`, buf);
        } catch {}
      }
      const blob = await zip.generateAsync({ type: "blob" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${campaign.slug}-thiep-moi-${ready.length}.zip`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
      toast(`Đã đóng gói & tải xuống ${ready.length} thiệp (.zip)!`);
    } catch (e) {
      toast((e as Error).message, "bad");
    } finally {
      setZipping(false);
    }
  }

  async function sendOneEmail(g: CampaignGuest) {
    setBusyGuestId(g.id);
    try {
      const res = await api<{ guest: CampaignGuest }>(`/api/campaigns/${campaign.id}/guests/${g.id}`, { method: "POST" });
      if (res.guest) setGuests((prev) => prev.map((x) => (x.id === g.id ? res.guest : x)));
      toast(`Đã gửi thiệp tới ${g.email}`);
    } catch (e) {
      toast((e as Error).message, "bad");
    } finally {
      setBusyGuestId(null);
    }
  }

  async function removeGuest(g: CampaignGuest) {
    if (!confirm(`Xoá khách mời "${g.name}"?`)) return;
    setBusyGuestId(g.id);
    try {
      await api(`/api/campaigns/${campaign.id}/guests/${g.id}`, { method: "DELETE" });
      setGuests((prev) => prev.filter((x) => x.id !== g.id));
      toast("Đã xoá khách mời");
    } catch (e) {
      toast((e as Error).message, "bad");
    } finally {
      setBusyGuestId(null);
    }
  }

  /* ---------------- Google Sheet / CSV Inspect + AI Mapping ---------------- */
  async function inspectSheet() {
    if (!sheetUrl.trim()) {
      toast("Vui lòng dán link Google Sheet trước", "bad");
      return;
    }
    setInspecting(true);
    setImportSource("sheet");
    try {
      const res = await api<InspectResult>(`/api/campaigns/${campaign.id}/guests/inspect`, {
        method: "POST",
        json: { sheetUrl: sheetUrl.trim() },
      });
      setInspected(res);
      setMappingDraft(res.aiMapping);
      toast(`AI đã đọc ${res.totalRows} dòng & đề xuất ghép cột — hãy kiểm tra xác nhận!`);
    } catch (e) {
      toast((e as Error).message, "bad");
    } finally {
      setInspecting(false);
    }
  }

  async function inspectCsvFile(file: File) {
    setInspecting(true);
    setImportSource("csv");
    try {
      const csvText = await file.text();
      const res = await api<InspectResult>(`/api/campaigns/${campaign.id}/guests/inspect`, {
        method: "POST",
        json: { csvText },
      });
      setInspected(res);
      setMappingDraft(res.aiMapping);
      toast(`AI đã đọc ${res.totalRows} dòng từ file CSV — hãy kiểm tra xác nhận!`);
    } catch (e) {
      toast((e as Error).message, "bad");
    } finally {
      setInspecting(false);
    }
  }

  async function confirmImport() {
    if (!inspected) return;
    setImporting(true);
    try {
      const res = await api<{ added: number; guests: CampaignGuest[]; automation: CampaignAutomation }>(
        `/api/campaigns/${campaign.id}/guests`,
        {
          method: "POST",
          json: {
            mode: "bulk",
            source: importSource,
            sheetUrl: importSource === "sheet" ? sheetUrl.trim() : undefined,
            mapping: mappingDraft,
            rows: inspected.rows,
          },
        },
      );
      setGuests(res.guests);
      setAuto(res.automation);
      setInspected(null);
      setTab("guests");
      toast(`Đã nhập ${res.added} khách mời mới! Bấm "Tạo thiệp hàng loạt" để xuất toàn bộ thiệp.`);
    } catch (e) {
      toast((e as Error).message, "bad");
    } finally {
      setImporting(false);
    }
  }

  async function addManualGuest(e: React.FormEvent) {
    e.preventDefault();
    if (!addName.trim()) return;
    setAdding(true);
    try {
      const res = await api<{ guests: CampaignGuest[] }>(`/api/campaigns/${campaign.id}/guests`, {
        method: "POST",
        json: { mode: "single", name: addName.trim(), email: addEmail.trim(), photoUrl: addPhoto.trim(), fields: addFields },
      });
      setGuests(res.guests);
      setAddName("");
      setAddEmail("");
      setAddPhoto("");
      setAddFields({});
      setAddOpen(false);
      toast("Đã thêm khách mời mới");
    } catch (e) {
      toast((e as Error).message, "bad");
    } finally {
      setAdding(false);
    }
  }

  async function saveAutomationAndMail(e?: React.FormEvent) {
    e?.preventDefault();
    setSavingSettings(true);
    try {
      const res = await api<{ automation: CampaignAutomation; campaignMail: MailConfigPublic }>(
        `/api/campaigns/${campaign.id}/guests`,
        {
          method: "PUT",
          json: {
            action: "save",
            automation: {
              sheetUrl: auto.sheetUrl,
              autoEmailOnWebhook: auto.autoEmailOnWebhook,
              useSystemMail: auto.useSystemMail,
              emailSubject: auto.emailSubject,
              emailBody: auto.emailBody,
              mapping: auto.mapping,
            },
            campaignMail: auto.useSystemMail
              ? undefined
              : {
                  enabled: mail.enabled,
                  provider: mail.provider,
                  fromName: mail.fromName,
                  fromEmail: mail.fromEmail,
                  smtpHost: mail.smtpHost,
                  smtpPort: Number(mail.smtpPort) || 587,
                  smtpSecure: mail.smtpSecure,
                  smtpUser: mail.smtpUser,
                  smtpPass: smtpPass || undefined,
                  resendKey: resendKey || undefined,
                },
          },
        },
      );
      setAuto(res.automation);
      setMail(res.campaignMail);
      setSmtpPass("");
      setResendKey("");
      toast("Đã lưu cấu hình Tự động hoá & Email!");
    } catch (err) {
      toast((err as Error).message, "bad");
    } finally {
      setSavingSettings(false);
    }
  }

  async function sendTestEmail() {
    if (!testTo.trim()) {
      toast("Nhập địa chỉ email nhận thử trước", "bad");
      return;
    }
    setTestingMail(true);
    try {
      const r = await api<{ message: string }>(`/api/campaigns/${campaign.id}/guests`, {
        method: "PUT",
        json: { action: "test_mail", testTo: testTo.trim() },
      });
      toast(r.message);
    } catch (err) {
      toast((err as Error).message, "bad");
    } finally {
      setTestingMail(false);
    }
  }

  const webhookUrl = `${appUrl}/api/campaigns/${campaign.id}/guests/webhook?secret=${auto.webhookSecret}`;
  const appsScriptCode = `function onFormSubmit(e) {
  var sheet = e.range.getSheet();
  var headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
  var values = e.values;
  var payload = {};
  for (var i = 0; i < headers.length; i++) {
    payload[headers[i]] = values[i] || "";
  }
  UrlFetchApp.fetch("${webhookUrl}", {
    method: "post",
    contentType: "application/json",
    payload: JSON.stringify(payload),
    muteHttpExceptions: true
  });
}`;

  const copy = (txt: string) => {
    navigator.clipboard.writeText(txt);
    toast("Đã sao chép");
  };

  return (
    <div className="space-y-4">
      {/* Top KPI summary bar */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-2xl border border-line bg-white p-4 shadow-soft">
          <div className="text-xs text-ink-3">Tổng khách mời</div>
          <div className="mt-1 text-2xl font-bold tabular-nums text-ink">{stats.total}</div>
        </div>
        <div className="rounded-2xl border border-line bg-white p-4 shadow-soft">
          <div className="text-xs text-ink-3">Đã tạo thiệp</div>
          <div className="mt-1 text-2xl font-bold tabular-nums text-brand">{stats.rendered}</div>
        </div>
        <div className="rounded-2xl border border-line bg-white p-4 shadow-soft">
          <div className="text-xs text-ink-3">Đã gửi Email</div>
          <div className="mt-1 text-2xl font-bold tabular-nums text-emerald-700">{stats.emailed}</div>
        </div>
        <div className="rounded-2xl border border-line bg-white p-4 shadow-soft">
          <div className="text-xs text-ink-3">Tự gửi khi có đăng ký</div>
          <div className="mt-1 text-sm font-semibold text-ink">{auto.autoEmailOnWebhook ? "● Đang bật" : "Đang tắt"}</div>
        </div>
      </div>

      {/* Main 4-tab bar */}
      <Segmented<Tab>
        value={tab}
        onChange={setTab}
        className="w-full"
        options={[
          { value: "guests", label: `Danh sách & Thiệp (${guests.length})` },
          { value: "import", label: "Nhập Sheet / CSV (AI ghép cột)" },
          { value: "webhook", label: "Tự động Form / Webhook" },
          { value: "mail", label: "Cấu hình Email" },
        ]}
      />

      {/* Batch progress bar */}
      {batchProgress && (
        <div className="rounded-2xl border border-brand/30 bg-brand-50/50 p-4">
          <div className="flex items-center justify-between text-xs font-semibold text-ink">
            <span className="flex items-center gap-2"><Loader2 className="size-4 animate-spin text-brand" /> {batchProgress.label}</span>
            <span className="tabular-nums">{batchProgress.done}/{batchProgress.total}</span>
          </div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-white">
            <div
              className="h-2 rounded-full bg-brand transition-all"
              style={{ width: `${Math.round(((batchProgress.done + 0.5) / Math.max(1, batchProgress.total)) * 100)}%` }}
            />
          </div>
        </div>
      )}

      {/* ---------------- TAB 1: GUEST LIST & BATCH GENERATION ---------------- */}
      {tab === "guests" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-line bg-white p-4 shadow-soft">
            <div className="flex flex-wrap gap-2">
              <Button size="sm" disabled={Boolean(batchProgress)} onClick={() => void renderBatch(true)}>
                <Sparkles className="size-3.5" /> Tạo thiệp hàng loạt ({guests.filter((g) => !g.card_url).length} chưa tạo)
              </Button>
              {stats.rendered > 0 && (
                <>
                  <Button variant="secondary" size="sm" disabled={Boolean(batchProgress)} onClick={() => void renderBatch(false)}>
                    <RefreshCw className="size-3.5" /> Tạo lại tất cả
                  </Button>
                  <Button variant="secondary" size="sm" loading={zipping} onClick={() => void downloadAllZip()}>
                    <Download className="size-3.5" /> Tải tất cả (.zip)
                  </Button>
                  <Button variant="dark" size="sm" disabled={Boolean(batchProgress)} onClick={() => void emailBatch()}>
                    <Send className="size-3.5" /> Gửi Email hàng loạt
                  </Button>
                </>
              )}
            </div>
            <div className="flex gap-2">
              <Button variant="secondary" size="sm" onClick={() => setTab("import")}>
                <FileSpreadsheet className="size-3.5 text-brand" /> Nhập Sheet / CSV
              </Button>
              <Button variant="secondary" size="sm" onClick={() => setAddOpen(true)}>
                <Plus className="size-3.5" /> Thêm khách
              </Button>
            </div>
          </div>

          {guests.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-line bg-white p-12 text-center shadow-soft">
              <Users className="mx-auto size-8 text-ink-3" />
              <h3 className="mt-3 text-base font-semibold text-ink">Chưa có khách mời nào</h3>
              <p className="mx-auto mt-1 max-w-md text-xs text-ink-3">
                Dán link Google Sheet từ Form đăng ký để AI tự nhận diện cột họ tên, email, ảnh chân dung — hoặc kết nối Webhook để tự tạo & gửi thiệp ngay khi có khách đăng ký mới.
              </p>
              <div className="mt-5 flex flex-wrap justify-center gap-2">
                <Button size="sm" onClick={() => setTab("import")}>
                  <FileSpreadsheet className="size-4" /> Nhập từ Google Sheet / CSV
                </Button>
                <Button variant="secondary" size="sm" onClick={() => setTab("webhook")}>
                  <Webhook className="size-4" /> Kết nối Google Form tự động
                </Button>
              </div>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {guests.map((g) => (
                <div key={g.id} className="flex flex-col overflow-hidden rounded-2xl border border-line bg-white shadow-soft">
                  <div className="relative aspect-square overflow-hidden border-b border-line-subtle bg-canvas">
                    {g.card_url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={g.card_url} alt={g.name} className="size-full object-contain" />
                    ) : g.photo_url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={g.photo_url.startsWith("/") ? g.photo_url : `/api/proxy-image?url=${encodeURIComponent(g.photo_url)}`}
                        alt={g.name}
                        className="size-full object-cover opacity-75"
                      />
                    ) : (
                      <div className="grid size-full place-items-center text-xs text-ink-3">Chưa có ảnh thiệp</div>
                    )}
                    <div className="absolute left-2.5 top-2.5">
                      {g.status === "emailed" ? (
                        <Badge tone="ok"><CheckCircle2 className="size-3" /> Đã gửi mail</Badge>
                      ) : g.status === "failed" ? (
                        <Badge tone="bad"><XCircle className="size-3" /> Lỗi gửi</Badge>
                      ) : g.card_url ? (
                        <Badge tone="blue">Đã tạo thiệp</Badge>
                      ) : (
                        <Badge tone="warn">Chờ tạo</Badge>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-1 flex-col p-3.5">
                    <div className="truncate text-sm font-semibold text-ink">{g.name}</div>
                    <div className="truncate text-xs text-ink-3">{g.email || "Chưa có email"}</div>
                    {g.email_error && <div className="mt-1 line-clamp-2 text-[11px] text-bad">{g.email_error}</div>}

                    <div className="mt-auto flex flex-wrap items-center justify-between gap-1 border-t border-line-subtle pt-3">
                      <div className="flex gap-1">
                        <button
                          type="button"
                          onClick={() => setEditingGuest(g)}
                          className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg border border-line bg-canvas px-2 text-xs font-medium text-ink transition hover:border-brand"
                          title="Chỉnh sửa riêng thiệp này"
                        >
                          <SlidersHorizontal className="size-3.5" /> Chỉnh riêng
                        </button>
                        {g.email && g.card_url && (
                          <button
                            type="button"
                            disabled={busyGuestId === g.id}
                            onClick={() => void sendOneEmail(g)}
                            className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg bg-ink px-2 text-xs font-medium text-white transition hover:bg-ink-2 disabled:opacity-40"
                            title={g.status === "emailed" ? "Gửi lại email" : "Gửi email"}
                          >
                            <Send className="size-3" /> {g.status === "emailed" ? "Gửi lại" : "Gửi"}
                          </button>
                        )}
                      </div>
                      <div className="flex items-center gap-0.5">
                        {g.card_url && (
                          <a
                            href={g.card_url}
                            download={`${g.name || g.id}.png`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="rounded-lg p-1.5 text-ink-3 hover:bg-surface-2 hover:text-ink"
                            title="Tải ảnh thiệp"
                          >
                            <Download className="size-4" />
                          </a>
                        )}
                        <button
                          type="button"
                          disabled={busyGuestId === g.id}
                          onClick={() => void removeGuest(g)}
                          className="cursor-pointer rounded-lg p-1.5 text-ink-3 hover:bg-red-50 hover:text-bad"
                          title="Xoá"
                        >
                          <Trash2 className="size-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ---------------- TAB 2: IMPORT GOOGLE SHEET / CSV + AI COLUMN MAPPING CONFIRMATION ---------------- */}
      {tab === "import" && (
        <div className="space-y-4">
          <div className="grid gap-4 lg:grid-cols-2">
            <section className="space-y-3 rounded-2xl border border-line bg-white p-5 shadow-soft">
              <div className="flex items-center gap-2 text-sm font-semibold text-ink">
                <FileSpreadsheet className="size-4 text-brand" /> Cách 1: Nhập từ link Google Sheet
              </div>
              <p className="text-xs text-ink-3">
                Mở Google Sheet kết nối với Google Form → bấm <b>Chia sẻ → Bất kỳ ai có liên kết đều xem được</b> → dán link vào đây. Link ảnh Google Drive trong Sheet sẽ được tự động nhận diện.
              </p>
              <div className="flex gap-2">
                <Input
                  value={sheetUrl}
                  onChange={(e) => setSheetUrl(e.target.value)}
                  placeholder="https://docs.google.com/spreadsheets/d/..."
                  className="font-mono text-xs"
                />
                <Button loading={inspecting && importSource === "sheet"} onClick={() => void inspectSheet()}>
                  <Sparkles className="size-4" /> AI đọc cột
                </Button>
              </div>
            </section>

            <section className="space-y-3 rounded-2xl border border-line bg-white p-5 shadow-soft">
              <div className="flex items-center gap-2 text-sm font-semibold text-ink">
                <Upload className="size-4 text-brand" /> Cách 2: Tải lên file CSV (xuất từ Excel / Google Sheet)
              </div>
              <p className="text-xs text-ink-3">
                Hỗ trợ file <code>.csv</code> UTF-8 xuất từ Excel, Google Form hoặc GODA Form (tối đa 500 khách/lần).
              </p>
              <label className="flex h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-line bg-canvas text-xs font-semibold text-ink transition hover:border-brand">
                <Upload className="size-4 text-brand" />
                <span>{inspecting && importSource === "csv" ? "AI đang phân tích file CSV..." : "Chọn file .csv từ máy tính"}</span>
                <input
                  type="file"
                  accept=".csv,text/csv"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    e.target.value = "";
                    if (f) void inspectCsvFile(f);
                  }}
                />
              </label>
            </section>
          </div>

          {/* AI Column Mapping Confirmation Card */}
          {inspected && (
            <section className="space-y-4 rounded-2xl border-2 border-brand/40 bg-white p-5 shadow-lift">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1 text-xs font-semibold text-brand">
                    <Sparkles className="size-3.5" /> AI đã phân tích {inspected.totalRows} khách · Mời bạn xác nhận ghép cột
                  </div>
                  <p className="mt-2 text-sm text-ink-2">{inspected.aiNote}</p>
                </div>
                <Button loading={importing} onClick={() => void confirmImport()}>
                  <Check className="size-4" /> Xác nhận & Nhập {inspected.totalRows} khách
                </Button>
              </div>

              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <Field label="Cột Họ và tên (định danh khách)">
                  <Select value={mappingDraft.nameCol} onChange={(e) => setMappingDraft((m) => ({ ...m, nameCol: e.target.value }))}>
                    <option value="">— Không chọn —</option>
                    {inspected.headers.map((h) => <option key={h} value={h}>{h}</option>)}
                  </Select>
                </Field>
                <Field label="Cột Email (để tự động gửi thiệp)">
                  <Select value={mappingDraft.emailCol} onChange={(e) => setMappingDraft((m) => ({ ...m, emailCol: e.target.value }))}>
                    <option value="">— Không chọn —</option>
                    {inspected.headers.map((h) => <option key={h} value={h}>{h}</option>)}
                  </Select>
                </Field>
                <Field label="Cột Ảnh chân dung (URL / Google Drive)">
                  <Select value={mappingDraft.photoCol} onChange={(e) => setMappingDraft((m) => ({ ...m, photoCol: e.target.value }))}>
                    <option value="">— Không chọn —</option>
                    {inspected.headers.map((h) => <option key={h} value={h}>{h}</option>)}
                  </Select>
                </Field>
                {campaign.config.texts.map((tf) => (
                  <Field key={tf.id} label={`Ô chữ trên thiệp: "${tf.label}"`}>
                    <Select
                      value={mappingDraft.textCols[tf.id] || ""}
                      onChange={(e) =>
                        setMappingDraft((m) => ({ ...m, textCols: { ...m.textCols, [tf.id]: e.target.value } }))
                      }
                    >
                      <option value="">— Bỏ trống —</option>
                      {inspected.headers.map((h) => <option key={h} value={h}>{h}</option>)}
                    </Select>
                  </Field>
                ))}
              </div>

              {/* Preview first 3 rows */}
              <div className="overflow-x-auto rounded-xl border border-line">
                <table className="w-full text-left text-xs">
                  <thead className="bg-canvas text-ink-3">
                    <tr>
                      <th className="px-3 py-2">Tên khách</th>
                      <th className="px-3 py-2">Email</th>
                      <th className="px-3 py-2">Ảnh chân dung</th>
                      {campaign.config.texts.map((tf) => (
                        <th key={tf.id} className="px-3 py-2">{tf.label}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {inspected.sampleRows.map((row, idx) => (
                      <tr key={idx}>
                        <td className="px-3 py-2 font-medium text-ink">{mappingDraft.nameCol ? row[mappingDraft.nameCol] : "—"}</td>
                        <td className="px-3 py-2 text-ink-2">{mappingDraft.emailCol ? row[mappingDraft.emailCol] : "—"}</td>
                        <td className="max-w-[180px] truncate px-3 py-2 font-mono text-[11px] text-ink-3">
                          {mappingDraft.photoCol ? row[mappingDraft.photoCol] || "—" : "—"}
                        </td>
                        {campaign.config.texts.map((tf) => (
                          <td key={tf.id} className="px-3 py-2 text-ink-2">
                            {mappingDraft.textCols[tf.id] ? row[mappingDraft.textCols[tf.id]] : "—"}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </div>
      )}

      {/* ---------------- TAB 3: REAL-TIME WEBHOOK / GOOGLE FORM APPS SCRIPT ---------------- */}
      {tab === "webhook" && (
        <div className="space-y-4">
          <section className="space-y-4 rounded-2xl border border-line bg-white p-5 shadow-soft">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-semibold text-ink">Tự động tạo & gửi thiệp ngay khi có đăng ký mới</h3>
                <p className="mt-0.5 text-xs text-ink-3">
                  Mỗi khi khách gửi Google Form, GODA Form hoặc Webhook API, hệ thống tự dựng ảnh thiệp PNG, lưu trữ lên R2 và gửi thẳng về email của khách.
                </p>
              </div>
              <div className="flex items-center gap-3">
                <Switch
                  checked={auto.autoEmailOnWebhook}
                  onChange={(v) => setAuto((a) => ({ ...a, autoEmailOnWebhook: v }))}
                />
                <Button size="sm" loading={savingSettings} onClick={() => void saveAutomationAndMail()}>
                  <Save className="size-3.5" /> Lưu
                </Button>
              </div>
            </div>

            <Field label="Webhook URL (dùng cho GODA Form, Zapier, Make, n8n, Google Apps Script)">
              <div className="flex gap-2">
                <Input readOnly value={webhookUrl} className="font-mono text-xs" />
                <Button variant="secondary" onClick={() => copy(webhookUrl)}>
                  <Copy className="size-4" /> Sao chép
                </Button>
              </div>
            </Field>

            <div className="rounded-xl border border-line bg-canvas p-4">
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-ink">Mã Google Apps Script (gắn vào Google Sheet của Google Form — 3 bước)</span>
                <Button size="sm" variant="secondary" onClick={() => copy(appsScriptCode)}>
                  <Copy className="size-3.5" /> Sao chép mã
                </Button>
              </div>
              <ol className="mb-3 list-decimal space-y-1 pl-4 text-xs text-ink-2">
                <li>Mở Google Sheet kết nối Google Form → chọn <b>Tiện ích mở rộng (Extensions) → Apps Script</b>.</li>
                <li>Dán đoạn mã dưới đây vào, bấm Lưu (Ctrl+S).</li>
                <li>Vào mục <b>Triggers (biểu tượng đồng hồ) → Add Trigger</b> → chọn hàm <code>onFormSubmit</code>, sự kiện <b>On form submit</b> → Lưu là xong!</li>
              </ol>
              <pre className="overflow-x-auto rounded-xl bg-stone-900 p-3 font-mono text-[11px] leading-relaxed text-stone-100">
                <code>{appsScriptCode}</code>
              </pre>
            </div>
          </section>
        </div>
      )}

      {/* ---------------- TAB 4: EMAIL CONFIGURATION (SMTP / RESEND) ---------------- */}
      {tab === "mail" && (
        <form onSubmit={saveAutomationAndMail} className="space-y-4 rounded-2xl border border-line bg-white p-5 shadow-soft">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-semibold text-ink">Cấu hình Email gửi thiệp tự động</h3>
              <p className="mt-0.5 text-xs text-ink-3">
                Dùng máy chủ Email mặc định của hệ thống hoặc tự cấu hình SMTP (Gmail / Mail công ty) / Resend API riêng cho chiến dịch này.
              </p>
            </div>
            <Button type="submit" size="sm" loading={savingSettings}>
              <Save className="size-3.5" /> Lưu cấu hình
            </Button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-canvas p-3.5">
            <div>
              <div className="text-sm font-semibold text-ink">Dùng cấu hình Email mặc định của hệ thống</div>
              <div className="text-xs text-ink-3">
                {systemMailEnabled
                  ? "Hệ thống đã cấu hình sẵn máy chủ gửi Email — bạn có thể dùng ngay mà không cần tự nhập SMTP."
                  : "Hệ thống chưa bật Email mặc định — hãy tắt mục này để tự nhập SMTP / Resend riêng của bạn."}
              </div>
            </div>
            <Switch checked={auto.useSystemMail} onChange={(v) => setAuto((a) => ({ ...a, useSystemMail: v }))} />
          </div>

          {!auto.useSystemMail && (
            <div className="space-y-3 rounded-xl border border-line p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-ink-3">Máy chủ Email riêng của chiến dịch</span>
                <Switch checked={mail.enabled} onChange={(v) => setMail((m) => ({ ...m, enabled: v }))} />
              </div>

              <Segmented<MailProvider>
                value={mail.provider}
                onChange={(v) => setMail((m) => ({ ...m, provider: v }))}
                options={[
                  { value: "smtp", label: "SMTP (Gmail / Mail doanh nghiệp)" },
                  { value: "resend", label: "Resend API" },
                ]}
              />

              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Tên người gửi">
                  <Input value={mail.fromName} onChange={(e) => setMail((m) => ({ ...m, fromName: e.target.value }))} placeholder="Ban tổ chức sự kiện" />
                </Field>
                <Field label="Email người gửi">
                  <Input value={mail.fromEmail} onChange={(e) => setMail((m) => ({ ...m, fromEmail: e.target.value }))} placeholder="sukien@congty.vn" />
                </Field>
              </div>

              {mail.provider === "smtp" ? (
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <Field label="SMTP Host">
                    <Input value={mail.smtpHost} onChange={(e) => setMail((m) => ({ ...m, smtpHost: e.target.value }))} placeholder="smtp.gmail.com" className="font-mono text-xs" />
                  </Field>
                  <Field label="Port">
                    <Input type="number" value={mail.smtpPort} onChange={(e) => setMail((m) => ({ ...m, smtpPort: Number(e.target.value) || 587 }))} className="font-mono text-xs" />
                  </Field>
                  <Field label="Tài khoản SMTP">
                    <Input value={mail.smtpUser} onChange={(e) => setMail((m) => ({ ...m, smtpUser: e.target.value }))} placeholder="you@gmail.com" className="font-mono text-xs" />
                  </Field>
                  <Field label="Mật khẩu ứng dụng" hint={mail.hasSmtpPass ? `Đã lưu (${mail.smtpPassHint})` : "Gmail App Password"}>
                    <Input type="password" value={smtpPass} onChange={(e) => setSmtpPass(e.target.value)} placeholder={mail.hasSmtpPass ? "••••••••" : "App password"} autoComplete="new-password" className="font-mono text-xs" />
                  </Field>
                </div>
              ) : (
                <Field label="Resend API Key" hint={mail.hasResendKey ? `Đã lưu (${mail.resendKeyHint})` : "Lấy miễn phí tại resend.com"}>
                  <Input type="password" value={resendKey} onChange={(e) => setResendKey(e.target.value)} placeholder={mail.hasResendKey ? "••••••••" : "re_..."} autoComplete="new-password" className="font-mono text-xs" />
                </Field>
              )}
            </div>
          )}

          <div className="space-y-3 border-t border-line pt-4">
            <div className="text-sm font-semibold text-ink">Mẫu nội dung Email gửi khách</div>
            <Field label="Tiêu đề Email" hint="Biến hỗ trợ: {{name}}, {{campaign_title}}">
              <Input value={auto.emailSubject} onChange={(e) => setAuto((a) => ({ ...a, emailSubject: e.target.value }))} />
            </Field>
            <Field label="Nội dung Email" hint="Biến hỗ trợ: {{name}}, {{campaign_title}}, {{card_url}}, {{self_edit_url}}">
              <Textarea rows={4} value={auto.emailBody} onChange={(e) => setAuto((a) => ({ ...a, emailBody: e.target.value }))} />
            </Field>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line-subtle pt-3">
            <div className="flex flex-1 items-center gap-2">
              <Input value={testTo} onChange={(e) => setTestTo(e.target.value)} placeholder="Nhập email nhận thử (lưu cấu hình trước)..." className="h-9 max-w-xs text-xs" />
              <Button type="button" variant="secondary" size="sm" loading={testingMail} onClick={() => void sendTestEmail()}>
                <Mail className="size-3.5" /> Gửi mail thử
              </Button>
            </div>
            <Button type="submit" size="sm" loading={savingSettings}>
              <Save className="size-3.5" /> Lưu cấu hình
            </Button>
          </div>
        </form>
      )}

      {/* ---------------- ADD MANUAL GUEST MODAL ---------------- */}
      {addOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-sm" onClick={() => setAddOpen(false)}>
          <form onSubmit={addManualGuest} className="w-full max-w-md space-y-3.5 rounded-3xl border border-line bg-white p-6 shadow-lift" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-ink">Thêm khách mời thủ công</h3>
              <button type="button" onClick={() => setAddOpen(false)} className="rounded-full p-1 text-ink-3 hover:bg-black/5"><X className="size-5" /></button>
            </div>
            <Field label="Họ và tên *">
              <Input required value={addName} onChange={(e) => setAddName(e.target.value)} placeholder="Nguyễn Minh Anh" />
            </Field>
            <Field label="Email (tuỳ chọn)">
              <Input type="email" value={addEmail} onChange={(e) => setAddEmail(e.target.value)} placeholder="khach@congty.vn" />
            </Field>
            <Field label="Link ảnh chân dung (HTTPS hoặc Google Drive)">
              <Input value={addPhoto} onChange={(e) => setAddPhoto(e.target.value)} placeholder="https://drive.google.com/..." className="font-mono text-xs" />
            </Field>
            {campaign.config.texts.map((tf) => (
              <Field key={tf.id} label={tf.label}>
                <Input
                  value={addFields[tf.id] || ""}
                  onChange={(e) => setAddFields((f) => ({ ...f, [tf.id]: e.target.value }))}
                  placeholder={tf.placeholder}
                />
              </Field>
            ))}
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="ghost" onClick={() => setAddOpen(false)}>Huỷ</Button>
              <Button type="submit" loading={adding}><Plus className="size-4" /> Thêm khách</Button>
            </div>
          </form>
        </div>
      )}

      {/* ---------------- PER-GUEST FINE-TUNING MODAL ---------------- */}
      {editingGuest && (
        <GuestCardEditorModal
          campaign={campaign}
          guest={editingGuest}
          onClose={() => setEditingGuest(null)}
          onSaved={(updated) => {
            setGuests((prev) => prev.map((x) => (x.id === updated.id ? updated : x)));
            setEditingGuest(null);
          }}
        />
      )}
    </div>
  );
}

/* ---------------- Per-Guest Fine-Tuning Modal (Zoom, Pan, Rotate, Text Override) ---------------- */
function GuestCardEditorModal({
  campaign,
  guest,
  onClose,
  onSaved,
}: {
  campaign: CampaignPublic;
  guest: CampaignGuest;
  onClose: () => void;
  onSaved: (g: CampaignGuest) => void;
}) {
  const toast = useToast();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [name, setName] = useState(guest.name);
  const [email, setEmail] = useState(guest.email);
  const [photoUrl, setPhotoUrl] = useState(guest.photo_url);
  const [fields, setFields] = useState<Record<string, string>>({ ...guest.fields });
  const [ov, setOv] = useState<GuestOverrides>({
    scale: guest.overrides.scale ?? 1,
    dx: guest.overrides.dx ?? 0,
    dy: guest.overrides.dy ?? 0,
    rotate: guest.overrides.rotate ?? 0,
    fontScale: guest.overrides.fontScale ?? 1,
  });
  const [saving, setSaving] = useState(false);

  const [frameImg, setFrameImg] = useState<HTMLImageElement | null>(null);
  const [photoImg, setPhotoImg] = useState<HTMLImageElement | null>(null);

  useEffect(() => {
    if (campaign.config.frameUrl) {
      loadImage(campaign.config.frameUrl).then(setFrameImg).catch(() => setFrameImg(null));
    }
  }, [campaign.config.frameUrl]);

  useEffect(() => {
    if (!photoUrl) {
      setPhotoImg(null);
      return;
    }
    const src = photoUrl.startsWith("/") || photoUrl.startsWith("data:") ? photoUrl : `/api/proxy-image?url=${encodeURIComponent(photoUrl)}`;
    loadImage(src).then(setPhotoImg).catch(() => setPhotoImg(null));
  }, [photoUrl]);

  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv) return;
    const cfg = makeScaledConfig(campaign.config, ov.fontScale || 1);
    cv.width = cfg.width;
    cv.height = cfg.height;
    const ctx = cv.getContext("2d")!;
    const photo = emptyPhoto();
    if (photoImg) {
      photo.img = photoImg;
      photo.natW = photoImg.naturalWidth || photoImg.width;
      photo.natH = photoImg.naturalHeight || photoImg.height;
      photo.scale = ov.scale ?? 1;
      photo.dx = ov.dx ?? 0;
      photo.dy = ov.dy ?? 0;
      photo.rotate = ov.rotate ?? 0;
    }
    const vals = { ...fields };
    if (cfg.texts[0] && !vals[cfg.texts[0].id] && name) vals[cfg.texts[0].id] = name;
    render(ctx, cfg, { frame: frameImg, photo, values: vals });
  }, [campaign.config, frameImg, photoImg, fields, name, ov]);

  async function saveAndRender(sendEmailAfter: boolean) {
    setSaving(true);
    try {
      const cv = canvasRef.current!;
      const mime = campaign.config.format === "jpg" ? "image/jpeg" : "image/png";
      const blob = await new Promise<Blob>((res, rej) => cv.toBlob((b) => (b ? res(b) : rej(new Error("Lỗi xuất ảnh"))), mime, 0.92));
      const ext = campaign.config.format === "jpg" ? "jpg" : "png";
      const cardUrl = await uploadCardBlob(blob, `guest-${guest.id}.${ext}`);

      const patched = await api<{ guest: CampaignGuest }>(`/api/campaigns/${campaign.id}/guests/${guest.id}`, {
        method: "PATCH",
        json: { name, email, photoUrl, fields, overrides: ov, cardUrl, status: "rendered" },
      });
      let finalGuest = patched.guest;

      if (sendEmailAfter && email.trim()) {
        const sent = await api<{ guest: CampaignGuest }>(`/api/campaigns/${campaign.id}/guests/${guest.id}`, { method: "POST" });
        finalGuest = sent.guest;
        toast(`Đã cập nhật thiệp và gửi lại email tới ${email}!`);
      } else {
        toast("Đã lưu & cập nhật ảnh thiệp cho khách mời!");
      }
      onSaved(finalGuest);
    } catch (e) {
      toast((e as Error).message, "bad");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-3 backdrop-blur-sm sm:p-5" onClick={onClose}>
      <div className="grid max-h-[92dvh] w-full max-w-4xl overflow-hidden rounded-3xl border border-line bg-white shadow-lift lg:grid-cols-[1fr_360px]" onClick={(e) => e.stopPropagation()}>
        <div className="flex flex-col items-center justify-center bg-canvas p-5">
          <canvas ref={canvasRef} className="max-h-[70dvh] w-auto max-w-full rounded-2xl border border-line bg-white shadow-soft" />
        </div>

        <div className="flex flex-col overflow-y-auto border-t border-line p-5 lg:border-l lg:border-t-0">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="flex items-center gap-1.5 text-base font-bold text-ink">
              <PenLine className="size-4 text-brand" /> Chỉnh sửa thiệp riêng
            </h3>
            <button type="button" onClick={onClose} className="rounded-full p-1 text-ink-3 hover:bg-black/5"><X className="size-5" /></button>
          </div>

          <div className="space-y-3">
            <Field label="Họ và tên">
              <Input value={name} onChange={(e) => setName(e.target.value)} className="h-9 text-sm" />
            </Field>
            <Field label="Email">
              <Input value={email} onChange={(e) => setEmail(e.target.value)} className="h-9 text-sm" />
            </Field>
            <Field label="Link ảnh chân dung">
              <Input value={photoUrl} onChange={(e) => setPhotoUrl(e.target.value)} className="h-9 font-mono text-xs" />
            </Field>

            {campaign.config.texts.map((tf) => (
              <Field key={tf.id} label={tf.label}>
                <Input
                  value={fields[tf.id] ?? (campaign.config.texts[0]?.id === tf.id ? name : "")}
                  onChange={(e) => setFields((f) => ({ ...f, [tf.id]: e.target.value }))}
                  className="h-9 text-sm"
                />
              </Field>
            ))}

            <div className="space-y-2.5 border-t border-line pt-3">
              <div className="text-xs font-semibold text-ink">Căn chỉnh ảnh & chữ riêng cho khách này</div>
              <label className="block text-xs text-ink-2">
                Phóng to ảnh ({Math.round((ov.scale ?? 1) * 100)}%)
                <input type="range" min={0.6} max={2.4} step={0.05} value={ov.scale ?? 1} onChange={(e) => setOv((o) => ({ ...o, scale: Number(e.target.value) }))} className="mt-1 w-full" />
              </label>
              <label className="block text-xs text-ink-2">
                Dịch ngang ({ov.dx ?? 0}px)
                <input type="range" min={-250} max={250} step={5} value={ov.dx ?? 0} onChange={(e) => setOv((o) => ({ ...o, dx: Number(e.target.value) }))} className="mt-1 w-full" />
              </label>
              <label className="block text-xs text-ink-2">
                Dịch dọc ({ov.dy ?? 0}px)
                <input type="range" min={-250} max={250} step={5} value={ov.dy ?? 0} onChange={(e) => setOv((o) => ({ ...o, dy: Number(e.target.value) }))} className="mt-1 w-full" />
              </label>
              <label className="block text-xs text-ink-2">
                Tỉ lệ cỡ chữ ({Math.round((ov.fontScale ?? 1) * 100)}%)
                <input type="range" min={0.65} max={1.4} step={0.05} value={ov.fontScale ?? 1} onChange={(e) => setOv((o) => ({ ...o, fontScale: Number(e.target.value) }))} className="mt-1 w-full" />
              </label>
            </div>
          </div>

          <div className="mt-5 flex flex-col gap-2 border-t border-line pt-4">
            <Button loading={saving} onClick={() => void saveAndRender(false)}>
              <Save className="size-4" /> Lưu & Xuất lại thiệp
            </Button>
            {email.trim() && (
              <Button variant="secondary" loading={saving} onClick={() => void saveAndRender(true)}>
                <Send className="size-4" /> Lưu & Gửi lại Email
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
