import { handle, ok } from "@/lib/api";
import { all, one } from "@/lib/db";
import { rateLimit } from "@/lib/ratelimit";

export interface PulseItem {
  name: string;
  at: number;
  source: string;
}

export interface CampaignPulse {
  totalDownloads: number;
  totalViews: number;
  recent: PulseItem[];
}

const CACHE_TTL = 30_000;
const g = globalThis as unknown as {
  __godaPulse?: Map<string, { at: number; data: CampaignPulse }>;
};
g.__godaPulse ||= new Map();

/** Privacy-safe display name extractor: strips emails, phones, URLs, and long text. */
function safeGuestName(metaRaw: string | null): string {
  if (!metaRaw) return "Một khách mời";
  try {
    const m = JSON.parse(metaRaw) as { names?: Record<string, string> };
    const vals = Object.values(m.names || {});
    for (const raw of vals) {
      const s = String(raw || "").trim();
      if (!s || s.length < 2) continue;
      // Reject emails, phone numbers, URLs
      if (/@|https?:\/\/|\d{7,}/i.test(s)) continue;
      const clean = s.replace(/\s+/g, " ").slice(0, 28);
      if (clean.length >= 2) return clean;
    }
  } catch {}
  return "Một khách mời";
}

export const GET = handle(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  rateLimit(req, "pulse", 60, 60_000);
  const { id } = await params;
  if (!id || id.length > 60) return ok({ totalDownloads: 0, totalViews: 0, recent: [] });

  const hit = g.__godaPulse!.get(id);
  if (hit && Date.now() - hit.at < CACHE_TTL) {
    return ok(hit.data);
  }

  const camp = await one<{ id: string; status: string }>(
    "SELECT id, status FROM campaigns WHERE id = ?",
    [id],
  );
  if (!camp || camp.status !== "published") {
    return ok({ totalDownloads: 0, totalViews: 0, recent: [] });
  }

  const [counts, recentRows] = await Promise.all([
    one<{ d: number; v: number }>(
      `SELECT
         SUM(CASE WHEN type = 'download' THEN 1 ELSE 0 END) AS d,
         SUM(CASE WHEN type = 'view' THEN 1 ELSE 0 END) AS v
       FROM events
       WHERE campaign_id = ?`,
      [id],
    ),
    all<{ meta: string | null; source: string | null; created_at: number }>(
      `SELECT meta, source, created_at
       FROM events
       WHERE campaign_id = ? AND type = 'download'
       ORDER BY created_at DESC
       LIMIT 8`,
      [id],
    ),
  ]);

  const data: CampaignPulse = {
    totalDownloads: Number(counts?.d || 0),
    totalViews: Number(counts?.v || 0),
    recent: recentRows.map((r) => ({
      name: safeGuestName(r.meta),
      at: Number(r.created_at),
      source: (r.source || "").slice(0, 24),
    })),
  };

  if (g.__godaPulse!.size > 500) g.__godaPulse!.clear();
  g.__godaPulse!.set(id, { at: Date.now(), data });

  return ok(data);
});
