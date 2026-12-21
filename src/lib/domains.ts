import "server-only";
import { one, run } from "./db";

/** Where customers point their CNAME. On Vercel this is the standard target. */
export const CNAME_TARGET = (process.env.CUSTOM_DOMAIN_TARGET || "cname.vercel-dns.com").toLowerCase();
export const APEX_A_RECORD = process.env.CUSTOM_DOMAIN_A || "76.76.21.21";
export const TXT_PREFIX = "_goda-verify";

export interface DomainRow {
  id: string;
  owner_id: string;
  hostname: string;
  campaign_id: string | null;
  verify_token: string;
  verified_at: number | null;
  created_at: number;
}

export function primaryHost() {
  try {
    return new URL(process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").hostname.toLowerCase();
  } catch {
    return "localhost";
  }
}

export function normalizeHost(input: string) {
  let h = input.trim().toLowerCase();
  h = h.replace(/^https?:\/\//, "").replace(/\/.*$/, "").replace(/:\d+$/, "").replace(/\.$/, "");
  if (!/^(?=.{4,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(h)) return null;
  return h;
}

export function isReservedHost(h: string) {
  const p = primaryHost();
  return h === p || h.endsWith("." + p) || h.endsWith(".vercel.app") || h.endsWith(".neon.tech") || h === "localhost";
}

/** DNS over HTTPS — works from serverless functions without UDP. */
async function doh(name: string, type: "TXT" | "CNAME" | "A"): Promise<string[]> {
  const urls = [
    `https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(name)}&type=${type}`,
    `https://dns.google/resolve?name=${encodeURIComponent(name)}&type=${type}`,
  ];
  for (const u of urls) {
    try {
      const r = await fetch(u, { headers: { accept: "application/dns-json" }, cache: "no-store", signal: AbortSignal.timeout(5000) });
      if (!r.ok) continue;
      const j = (await r.json()) as { Answer?: { data: string }[] };
      return (j.Answer || []).map((a) => a.data.replace(/^"|"$/g, "").replace(/"\s*"/g, "").replace(/\.$/, "").toLowerCase());
    } catch {}
  }
  throw new Error("DNS_UNAVAILABLE");
}

export async function checkDns(d: DomainRow) {
  const [txt, cname, a] = await Promise.all([
    doh(`${TXT_PREFIX}.${d.hostname}`, "TXT").catch(() => [] as string[]),
    doh(d.hostname, "CNAME").catch(() => [] as string[]),
    doh(d.hostname, "A").catch(() => [] as string[]),
  ]);
  const txtOk = txt.includes(d.verify_token.toLowerCase());
  const routeOk = cname.some((c) => c === CNAME_TARGET || c.endsWith(".vercel-dns.com")) || a.includes(APEX_A_RECORD);
  return { txtOk, routeOk, found: { txt, cname, a } };
}

/* ---------- Optional: attach the domain to the Vercel project automatically ---------- */
export interface VercelDomainSettings {
  token: string;
  projectId: string;
  teamId: string;
}

const vcCache = globalThis as unknown as { __godaVercel?: { at: number; v: VercelDomainSettings | null } };

export async function getVercelSettings(fresh = false): Promise<{
  cfg: { token: string; project: string; team: string; teamId: string } | null;
  source: "db" | "env" | "none";
}> {
  let dbCfg: VercelDomainSettings | null = null;
  if (!fresh && vcCache.__godaVercel && Date.now() - vcCache.__godaVercel.at < 30_000) {
    dbCfg = vcCache.__godaVercel.v;
  } else {
    try {
      const r = await one<{ v: string }>("SELECT v FROM settings WHERE k = 'vercel_domains'");
      if (r) {
        const j = JSON.parse(r.v) as Partial<VercelDomainSettings>;
        if (j.token && j.projectId) {
          dbCfg = {
            token: j.token.trim(),
            projectId: j.projectId.trim(),
            teamId: (j.teamId || "").trim(),
          };
        }
      }
    } catch {}
    vcCache.__godaVercel = { at: Date.now(), v: dbCfg };
  }

  if (dbCfg) {
    const team = dbCfg.teamId ? `?teamId=${encodeURIComponent(dbCfg.teamId)}` : "";
    return { cfg: { token: dbCfg.token, project: dbCfg.projectId, team, teamId: dbCfg.teamId }, source: "db" };
  }

  const token = (process.env.VERCEL_API_TOKEN || "").trim();
  const project = (process.env.VERCEL_PROJECT_ID || "").trim();
  const teamId = (process.env.VERCEL_TEAM_ID || "").trim();
  if (token && project) {
    const team = teamId ? `?teamId=${encodeURIComponent(teamId)}` : "";
    return { cfg: { token, project, team, teamId }, source: "env" };
  }
  return { cfg: null, source: "none" };
}

export async function saveVercelSettings(next: VercelDomainSettings) {
  const clean: VercelDomainSettings = {
    token: next.token.trim(),
    projectId: next.projectId.trim(),
    teamId: next.teamId.trim(),
  };
  await run(
    "INSERT INTO settings (k, v, updated_at) VALUES ('vercel_domains', ?, ?) ON CONFLICT (k) DO UPDATE SET v = EXCLUDED.v, updated_at = EXCLUDED.updated_at",
    [JSON.stringify(clean), Date.now()],
  );
  vcCache.__godaVercel = { at: Date.now(), v: clean.token && clean.projectId ? clean : null };
}

export async function vercelVerifyConnection(): Promise<{ ok: boolean; projectName?: string; message?: string }> {
  const { cfg } = await getVercelSettings(true);
  if (!cfg) return { ok: false, message: "Chưa cấu hình Vercel Token & Project ID" };
  try {
    const r = await fetch(`https://api.vercel.com/v9/projects/${encodeURIComponent(cfg.project)}${cfg.team}`, {
      headers: { Authorization: `Bearer ${cfg.token}` },
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    const j = (await r.json().catch(() => ({}))) as { name?: string; error?: { message?: string } };
    if (!r.ok) return { ok: false, message: j.error?.message || `Vercel HTTP ${r.status}` };
    return { ok: true, projectName: j.name || cfg.project };
  } catch (e) {
    return { ok: false, message: (e as Error).message };
  }
}

export const vercelAutomation = async () => !!(await getVercelSettings()).cfg;

export async function vercelAddDomain(host: string): Promise<{ ok: boolean; message?: string }> {
  const { cfg: v } = await getVercelSettings();
  if (!v) return { ok: false, message: "manual" };
  const r = await fetch(`https://api.vercel.com/v10/projects/${encodeURIComponent(v.project)}/domains${v.team}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${v.token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ name: host }),
  });
  if (r.ok) return { ok: true };
  const j = (await r.json().catch(() => ({}))) as { error?: { code?: string; message?: string } };
  if (j.error?.code === "domain_already_exists") return { ok: true };
  if (j.error?.code === "domain_already_in_use") {
    return {
      ok: false,
      message: "Tên miền này đang được gắn ở một project/tài khoản Vercel khác. Hãy gỡ khỏi project cũ rồi bấm Kiểm tra DNS lại để tự gắn.",
    };
  }
  return { ok: false, message: j.error?.message || `Vercel ${r.status}` };
}

export async function vercelRemoveDomain(host: string) {
  const { cfg: v } = await getVercelSettings();
  if (!v) return;
  await fetch(`https://api.vercel.com/v9/projects/${encodeURIComponent(v.project)}/domains/${encodeURIComponent(host)}${v.team}`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${v.token}` },
  }).catch(() => {});
}

export async function findVerifiedDomain(host: string) {
  return one<DomainRow>("SELECT * FROM domains WHERE hostname = ? AND verified_at IS NOT NULL", [host.toLowerCase()]);
}

export interface VercelChallenge { type: string; domain: string; value: string; reason?: string }

/**
 * Vercel may require its own TXT challenge (e.g. when the apex domain is already used by another
 * Vercel account). Ask Vercel to (re)verify and return any records still pending.
 */
export async function vercelDomainStatus(host: string): Promise<{ verified: boolean; challenges: VercelChallenge[] } | null> {
  const { cfg: v } = await getVercelSettings();
  if (!v) return null;
  const q = v.team;
  const auth = { Authorization: `Bearer ${v.token}` };
  try {
    let r = await fetch(`https://api.vercel.com/v9/projects/${encodeURIComponent(v.project)}/domains/${encodeURIComponent(host)}${q}`, { headers: auth, cache: "no-store" });
    if (!r.ok) return null;
    let d = (await r.json()) as { verified: boolean; verification?: VercelChallenge[] };
    if (!d.verified) {
      r = await fetch(`https://api.vercel.com/v9/projects/${encodeURIComponent(v.project)}/domains/${encodeURIComponent(host)}/verify${q}`, { method: "POST", headers: auth });
      if (r.ok) d = (await r.json()) as typeof d;
    }
    return { verified: !!d.verified, challenges: d.verified ? [] : d.verification || [] };
  } catch {
    return null;
  }
}
