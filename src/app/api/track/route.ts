import { z } from "zod";
import { one, run } from "@/lib/db";
import { handle, ok } from "@/lib/api";
import { rateLimit } from "@/lib/ratelimit";
import { EVENT_TYPES } from "@/lib/stats";

const schema = z.object({
  campaignId: z.string().max(40),
  type: z.enum(EVENT_TYPES as [string, ...string[]]),
  visitorId: z.string().max(40),
  source: z.string().max(80).optional(),
  names: z.record(z.string().max(30), z.string().max(120)).optional(),
});

const BOT_UA = /bot|crawler|spider|slurp|headless|lighthouse|pingdom|uptime|curl|wget|python-requests|scrapy/i;

// 60s in-memory metadata cache so /api/track avoids re-fetching full campaign JSON from Postgres on every event
const campCache = (globalThis as unknown as { __godaTrackCamp?: Map<string, { at: number; ok: boolean; collectNames: boolean }> });
campCache.__godaTrackCamp ||= new Map();

async function campaignMeta(id: string) {
  const m = campCache.__godaTrackCamp!;
  const hit = m.get(id);
  if (hit && Date.now() - hit.at < 60_000) return hit;
  const r = await one<{ status: string; config: string }>("SELECT status, config FROM campaigns WHERE id = ?", [id]);
  let collectNames = false;
  if (r?.config) {
    try {
      collectNames = Boolean((JSON.parse(r.config) as { collectNames?: boolean }).collectNames);
    } catch {}
  }
  const val = { at: Date.now(), ok: r?.status === "published", collectNames };
  if (m.size > 2000) m.clear();
  m.set(id, val);
  return val;
}

function device(ua: string) {
  if (/iPad|Tablet/i.test(ua)) return "Tablet";
  if (/Mobi|Android|iPhone/i.test(ua)) return /iPhone/i.test(ua) ? "iPhone" : "Android";
  return "Desktop";
}

export const POST = handle(async (req: Request) => {
  const ua = req.headers.get("user-agent") || "";
  if (!ua || BOT_UA.test(ua)) return ok({ ok: false });

  rateLimit(req, "track", 90, 60_000);
  const body = schema.parse(await req.json());
  const meta = await campaignMeta(body.campaignId);
  if (!meta.ok) return ok({ ok: false });

  const names = meta.collectNames && body.names ? body.names : undefined;
  await run("INSERT INTO events (campaign_id,type,visitor_id,device,source,meta,created_at) VALUES (?,?,?,?,?,?,?)", [
    body.campaignId,
    body.type,
    body.visitorId,
    device(ua),
    (body.source || "").toLowerCase(),
    names ? JSON.stringify({ names }) : null,
    Date.now(),
  ]);
  return ok();
});
