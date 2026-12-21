import "server-only";
import { nanoid } from "nanoid";
import { all, one, run } from "./db";

export interface GuestOverrides {
  scale?: number;
  dx?: number;
  dy?: number;
  rotate?: number;
  fontScale?: number;
}

export interface CampaignGuest {
  id: string;
  campaign_id: string;
  name: string;
  email: string;
  photo_url: string;
  fields: Record<string, string>;
  overrides: GuestOverrides;
  card_url: string;
  status: "pending" | "rendered" | "emailed" | "failed";
  email_error: string | null;
  emailed_at: number | null;
  source: "sheet" | "csv" | "webhook" | "manual";
  created_at: number;
  updated_at: number;
}

interface GuestRow {
  id: string;
  campaign_id: string;
  name: string;
  email: string;
  photo_url: string;
  fields: string;
  overrides: string;
  card_url: string;
  status: string;
  email_error: string | null;
  emailed_at: number | null;
  source: string;
  created_at: number;
  updated_at: number;
}

export interface CampaignAutomation {
  webhookSecret: string;
  sheetUrl: string;
  autoEmailOnWebhook: boolean;
  useSystemMail: boolean;
  emailSubject: string;
  emailBody: string;
  mapping: {
    nameCol: string;
    emailCol: string;
    photoCol: string;
    textCols: Record<string, string>;
  };
}

function hydrateGuest(r: GuestRow): CampaignGuest {
  let fields: Record<string, string> = {};
  let overrides: GuestOverrides = {};
  try {
    fields = JSON.parse(r.fields || "{}");
  } catch {}
  try {
    overrides = JSON.parse(r.overrides || "{}");
  } catch {}
  return {
    id: r.id,
    campaign_id: r.campaign_id,
    name: r.name || "",
    email: r.email || "",
    photo_url: r.photo_url || "",
    fields,
    overrides,
    card_url: r.card_url || "",
    status: (["pending", "rendered", "emailed", "failed"].includes(r.status) ? r.status : "pending") as CampaignGuest["status"],
    email_error: r.email_error || null,
    emailed_at: r.emailed_at ? Number(r.emailed_at) : null,
    source: (["sheet", "csv", "webhook", "manual"].includes(r.source) ? r.source : "manual") as CampaignGuest["source"],
    created_at: Number(r.created_at),
    updated_at: Number(r.updated_at),
  };
}

export async function listGuests(campaignId: string): Promise<CampaignGuest[]> {
  const rows = await all<GuestRow>(
    "SELECT * FROM campaign_guests WHERE campaign_id = ? ORDER BY created_at DESC LIMIT 1000",
    [campaignId],
  );
  return rows.map(hydrateGuest);
}

export async function getGuestById(id: string): Promise<CampaignGuest | null> {
  const r = await one<GuestRow>("SELECT * FROM campaign_guests WHERE id = ?", [id]);
  return r ? hydrateGuest(r) : null;
}

export async function createGuest(input: {
  campaignId: string;
  name: string;
  email?: string;
  photoUrl?: string;
  fields?: Record<string, string>;
  source?: CampaignGuest["source"];
}): Promise<CampaignGuest> {
  const id = nanoid(12);
  const now = Date.now();
  await run(
    `INSERT INTO campaign_guests (id, campaign_id, name, email, photo_url, fields, overrides, card_url, status, source, created_at, updated_at)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
    [
      id,
      input.campaignId,
      input.name.trim().slice(0, 120),
      (input.email || "").trim().toLowerCase().slice(0, 160),
      normalizePhotoUrl(input.photoUrl || "").slice(0, 600),
      JSON.stringify(input.fields || {}),
      "{}",
      "",
      "pending",
      input.source || "manual",
      now,
      now,
    ],
  );
  return (await getGuestById(id))!;
}

export async function updateGuest(
  id: string,
  patch: {
    name?: string;
    email?: string;
    photoUrl?: string;
    fields?: Record<string, string>;
    overrides?: GuestOverrides;
    cardUrl?: string;
    status?: CampaignGuest["status"];
    emailError?: string | null;
    emailedAt?: number | null;
  },
): Promise<CampaignGuest | null> {
  const cur = await getGuestById(id);
  if (!cur) return null;
  await run(
    `UPDATE campaign_guests SET name=?, email=?, photo_url=?, fields=?, overrides=?, card_url=?, status=?, email_error=?, emailed_at=?, updated_at=? WHERE id=?`,
    [
      patch.name !== undefined ? patch.name.trim().slice(0, 120) : cur.name,
      patch.email !== undefined ? patch.email.trim().toLowerCase().slice(0, 160) : cur.email,
      patch.photoUrl !== undefined ? normalizePhotoUrl(patch.photoUrl).slice(0, 600) : cur.photo_url,
      JSON.stringify(patch.fields !== undefined ? patch.fields : cur.fields),
      JSON.stringify(patch.overrides !== undefined ? patch.overrides : cur.overrides),
      patch.cardUrl !== undefined ? patch.cardUrl : cur.card_url,
      patch.status !== undefined ? patch.status : cur.status,
      patch.emailError !== undefined ? patch.emailError : cur.email_error,
      patch.emailedAt !== undefined ? patch.emailedAt : cur.emailed_at,
      Date.now(),
      id,
    ],
  );
  return getGuestById(id);
}

export async function deleteGuest(id: string) {
  await run("DELETE FROM campaign_guests WHERE id = ?", [id]);
}

export async function getAutomation(campaignId: string): Promise<CampaignAutomation> {
  try {
    const r = await one<{ v: string }>("SELECT v FROM settings WHERE k = ?", [`auto_camp:${campaignId}`]);
    if (r) {
      const parsed = JSON.parse(r.v) as Partial<CampaignAutomation>;
      return {
        webhookSecret: parsed.webhookSecret || nanoid(24),
        sheetUrl: parsed.sheetUrl || "",
        autoEmailOnWebhook: Boolean(parsed.autoEmailOnWebhook),
        useSystemMail: parsed.useSystemMail !== false,
        emailSubject: parsed.emailSubject || "Thiệp mời {{campaign_title}} dành riêng cho {{name}}",
        emailBody:
          parsed.emailBody ||
          "Xin chào {{name}},\n\nCảm ơn bạn đã đăng ký tham dự {{campaign_title}}. Thiệp mời cá nhân hoá của bạn đã sẵn sàng!\n\nBạn có thể tải thiệp chất lượng cao bên dưới hoặc bấm vào link để tự chỉnh lại ảnh chân dung nếu muốn.",
        mapping: {
          nameCol: parsed.mapping?.nameCol || "",
          emailCol: parsed.mapping?.emailCol || "",
          photoCol: parsed.mapping?.photoCol || "",
          textCols: parsed.mapping?.textCols || {},
        },
      };
    }
  } catch {}
  const fresh: CampaignAutomation = {
    webhookSecret: nanoid(24),
    sheetUrl: "",
    autoEmailOnWebhook: false,
    useSystemMail: true,
    emailSubject: "Thiệp mời {{campaign_title}} dành riêng cho {{name}}",
    emailBody:
      "Xin chào {{name}},\n\nCảm ơn bạn đã đăng ký tham dự {{campaign_title}}. Thiệp mời cá nhân hoá của bạn đã sẵn sàng!\n\nBạn có thể tải thiệp chất lượng cao bên dưới hoặc bấm vào link để tự chỉnh lại ảnh chân dung nếu muốn.",
    mapping: { nameCol: "", emailCol: "", photoCol: "", textCols: {} },
  };
  await saveAutomation(campaignId, fresh);
  return fresh;
}

export async function saveAutomation(campaignId: string, cfg: CampaignAutomation) {
  await run(
    "INSERT INTO settings (k, v, updated_at) VALUES (?, ?, ?) ON CONFLICT (k) DO UPDATE SET v = EXCLUDED.v, updated_at = EXCLUDED.updated_at",
    [`auto_camp:${campaignId}`, JSON.stringify(cfg), Date.now()],
  );
}

/* ---------------- Google Sheets, Google Drive & CSV Helpers ---------------- */

/** Converts Google Drive share URLs (from Google Forms file upload) into direct high-res image URLs. */
export function normalizePhotoUrl(raw: string): string {
  const s = (raw || "").trim();
  if (!s) return "";
  // Multiple links separated by comma (Google Form multi-file upload) → take first
  const first = s.split(/[\n,]+/)[0]?.trim() || s;
  const driveId =
    first.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/)?.[1] ||
    first.match(/drive\.google\.com\/(?:open|uc)\?[^#]*id=([a-zA-Z0-9_-]+)/)?.[1] ||
    first.match(/lh3\.googleusercontent\.com\/d\/([a-zA-Z0-9_-]+)/)?.[1];
  if (driveId) return `https://drive.google.com/thumbnail?id=${driveId}&sz=w1200`;
  return first;
}

/** Converts a Google Sheets URL to a direct CSV export URL. */
export function googleSheetToCsvUrl(raw: string): string | null {
  const s = (raw || "").trim();
  const id = s.match(/docs\.google\.com\/spreadsheets\/d\/([a-zA-Z0-9_-]+)/)?.[1];
  if (!id) return null;
  const gid = s.match(/[?&#]gid=(\d+)/)?.[1];
  return `https://docs.google.com/spreadsheets/d/${id}/export?format=csv${gid ? `&gid=${gid}` : ""}`;
}

/** RFC-4180 compliant CSV parser (handles Vietnamese UTF-8, BOM, quotes, multiline cells). */
export function parseCsv(input: string): { headers: string[]; rows: Record<string, string>[] } {
  const text = input.replace(/^\uFEFF/, "");
  const matrix: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(cell.trim());
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(cell.trim());
      if (row.some((c) => c.length > 0)) matrix.push(row);
      row = [];
      cell = "";
    } else {
      cell += ch;
    }
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell.trim());
    if (row.some((c) => c.length > 0)) matrix.push(row);
  }

  if (matrix.length === 0) return { headers: [], rows: [] };
  const headers = matrix[0].map((h, i) => h || `Cột ${i + 1}`);
  const rows = matrix.slice(1).map((r) => {
    const obj: Record<string, string> = {};
    headers.forEach((h, i) => {
      obj[h] = r[i] ?? "";
    });
    return obj;
  });
  return { headers, rows };
}
