import "server-only";
import { one, run } from "./db";
import { DEFAULT_COMMUNITY_SECTION, DEFAULT_DEMO_SECTION, DEFAULT_LOGIN, DEFAULT_NAV, DEFAULT_PRICING_SECTION, DEFAULT_SITE, DEFAULT_UPGRADE, DEFAULT_USECASES_SECTION, siteSchema, type SiteSettings } from "./siteTypes";

const g = globalThis as unknown as { __godaSite?: { at: number; v: SiteSettings } };

/**
 * Legacy saved configs (saved before v2 sections were editable) only stored 4 sections
 * while Demo & UseCases were hardcoded in HomeView. Upgrade them once so Admin sees
 * all 6 live blocks without losing any customized text.
 */
function upgradeLegacyHome(site: SiteSettings): SiteSettings {
  const curV = site.home.v ?? 0;
  if (curV >= 4) return site;
  const sections = [...site.home.sections];
  if (curV < 2) {
    if (!sections.some((s) => s.type === "demo")) {
      const heroIdx = sections.findIndex((s) => s.type === "hero");
      sections.splice(heroIdx >= 0 ? heroIdx + 1 : 0, 0, structuredClone(DEFAULT_DEMO_SECTION));
    }
    if (!sections.some((s) => s.type === "usecases")) {
      const stepsIdx = sections.findIndex((s) => s.type === "steps");
      sections.splice(stepsIdx >= 0 ? stepsIdx + 1 : sections.length, 0, structuredClone(DEFAULT_USECASES_SECTION));
    }
  }
  if (curV < 3 && !sections.some((s) => s.type === "pricing")) {
    const ctaIdx = sections.findIndex((s) => s.type === "cta");
    sections.splice(ctaIdx >= 0 ? ctaIdx : sections.length, 0, structuredClone(DEFAULT_PRICING_SECTION));
  }
  if (curV < 4 && !sections.some((s) => s.type === "community")) {
    const demoIdx = sections.findIndex((s) => s.type === "demo");
    sections.splice(demoIdx >= 0 ? demoIdx + 1 : 1, 0, structuredClone(DEFAULT_COMMUNITY_SECTION));
  }
  return { ...site, home: { v: 4, sections } };
}

export async function getSite(fresh = false): Promise<SiteSettings> {
  if (!fresh && g.__godaSite && Date.now() - g.__godaSite.at < 30_000) return g.__godaSite.v;
  let v = DEFAULT_SITE;
  try {
    const r = await one<{ v: string }>("SELECT v FROM settings WHERE k = 'site'");
    if (r) {
      const raw = JSON.parse(r.v) as Partial<SiteSettings>;
      const merged = {
        ...DEFAULT_SITE,
        ...raw,
        brand: { ...DEFAULT_SITE.brand, ...(raw.brand || {}) },
        nav: Array.isArray(raw.nav) ? raw.nav : DEFAULT_NAV,
        login: { ...DEFAULT_LOGIN, ...(raw.login || {}) },
        upgrade: { ...DEFAULT_UPGRADE, ...(raw.upgrade || {}) },
        sharedDomains: Array.isArray(raw.sharedDomains) ? raw.sharedDomains : [],
        seo: { ...DEFAULT_SITE.seo, ...(raw.seo || {}) },
      };
      const parsed = siteSchema.safeParse(merged);
      if (parsed.success) v = upgradeLegacyHome(parsed.data);
    }
  } catch {
    // DB unreachable → fall back to defaults so the public site still renders
  }
  g.__godaSite = { at: Date.now(), v };
  return v;
}

export async function saveSite(v: SiteSettings) {
  const cleanDomains = [...new Set((v.sharedDomains || []).map((d) => d.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\/.*$/, "")).filter((d) => d.includes(".")))];
  const normalized: SiteSettings = { ...v, sharedDomains: cleanDomains, home: { ...v.home, v: 4 } };
  await run("INSERT INTO settings (k, v, updated_at) VALUES ('site', ?, ?) ON CONFLICT (k) DO UPDATE SET v = EXCLUDED.v, updated_at = EXCLUDED.updated_at", [JSON.stringify(normalized), Date.now()]);
  g.__godaSite = { at: Date.now(), v: normalized };
}

/* ---------- Per-customer brand portals (feature: whiteLabel) ---------- */
const userCache = (globalThis as unknown as { __godaBrands?: Map<string, { at: number; v: SiteSettings | null }> });
userCache.__godaBrands ||= new Map();

/** Saved brand of a customer, or null if they never configured one. */
export async function getUserSite(userId: string, fresh = false): Promise<SiteSettings | null> {
  const m = userCache.__godaBrands!;
  const hit = m.get(userId);
  if (!fresh && hit && Date.now() - hit.at < 30_000) return hit.v;
  let v: SiteSettings | null = null;
  try {
    const r = await one<{ v: string }>("SELECT v FROM settings WHERE k = ?", ["brand:" + userId]);
    if (r) {
      const raw = JSON.parse(r.v) as Partial<SiteSettings>;
      const merged = {
        ...DEFAULT_SITE,
        ...raw,
        brand: { ...DEFAULT_SITE.brand, ...(raw.brand || {}) },
        nav: Array.isArray(raw.nav) ? raw.nav : [],
        login: { ...DEFAULT_LOGIN, ...(raw.login || {}) },
        seo: { ...DEFAULT_SITE.seo, ...(raw.seo || {}) },
      };
      const p = siteSchema.safeParse(merged);
      if (p.success) v = p.data;
    }
  } catch {}
  if (m.size > 5000) m.clear();
  m.set(userId, { at: Date.now(), v });
  return v;
}

export async function saveUserSite(userId: string, v: SiteSettings) {
  await run("INSERT INTO settings (k, v, updated_at) VALUES (?, ?, ?) ON CONFLICT (k) DO UPDATE SET v = EXCLUDED.v, updated_at = EXCLUDED.updated_at", ["brand:" + userId, JSON.stringify(v), Date.now()]);
  userCache.__godaBrands!.set(userId, { at: Date.now(), v });
}

/** Brand that applies to a customer's pages: their own if the plan allows it, else null. */
export async function activeBrand(owner: { id: string }, perms: { whiteLabel: boolean }) {
  return perms.whiteLabel ? getUserSite(owner.id) : null;
}

/* ---------- Access control (Super Admin) ---------- */
export type SignupMode = "open" | "approval" | "closed";

export interface AccessSettings {
  allowSignup: boolean;
  signupMode: SignupMode;
  message: string;
  pendingMessage: string;
  pendingContactUrl: string;
  trialEnabled: boolean;
  trialPlan: string;
  trialDays: number;
  fallbackPlan: string;
}

const DEFAULT_ACCESS: AccessSettings = {
  allowSignup: true,
  signupMode: "open",
  message: "Hệ thống đang tạm đóng đăng ký. Vui lòng liên hệ quản trị viên để được cấp tài khoản.",
  pendingMessage: "Cảm ơn bạn đã đăng ký! Tài khoản của bạn đang chờ quản trị viên phê duyệt. Bạn sẽ có thể đăng nhập ngay sau khi được kích hoạt.",
  pendingContactUrl: "",
  trialEnabled: false,
  trialPlan: "pro",
  trialDays: 7,
  fallbackPlan: "free",
};
const accessCache = globalThis as unknown as { __godaAccess?: { at: number; v: AccessSettings } };

function normalizeAccess(raw: Partial<AccessSettings> | null | undefined): AccessSettings {
  const merged = { ...DEFAULT_ACCESS, ...(raw || {}) };
  const mode: SignupMode =
    raw?.signupMode === "open" || raw?.signupMode === "approval" || raw?.signupMode === "closed"
      ? raw.signupMode
      : merged.allowSignup
        ? "open"
        : "closed";
  return {
    ...merged,
    signupMode: mode,
    allowSignup: mode !== "closed",
    trialDays: Math.min(365, Math.max(1, Number(merged.trialDays) || 7)),
  };
}

export async function getAccess(fresh = false): Promise<AccessSettings> {
  const c = accessCache.__godaAccess;
  if (!fresh && c && Date.now() - c.at < 30_000) return c.v;
  let v = DEFAULT_ACCESS;
  try {
    const r = await one<{ v: string }>("SELECT v FROM settings WHERE k = 'access'");
    if (r) v = normalizeAccess(JSON.parse(r.v));
  } catch {}
  accessCache.__godaAccess = { at: Date.now(), v };
  return v;
}

export async function saveAccess(v: Partial<AccessSettings>) {
  const clean = normalizeAccess(v);
  await run("INSERT INTO settings (k, v, updated_at) VALUES ('access', ?, ?) ON CONFLICT (k) DO UPDATE SET v = EXCLUDED.v, updated_at = EXCLUDED.updated_at", [JSON.stringify(clean), Date.now()]);
  accessCache.__godaAccess = { at: Date.now(), v: clean };
  return clean;
}
