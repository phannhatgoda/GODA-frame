import "server-only";
import crypto from "crypto";
import { one, run } from "./db";

export interface TurnstileStored {
  enabled: boolean;
  siteKey: string;
  secretEnc: string;
  secretHint: string;
}

export interface TurnstilePublic {
  enabled: boolean;
  siteKey: string;
  hasSecret: boolean;
  secretHint: string;
}

const DEFAULT_TS: TurnstileStored = {
  enabled: false,
  siteKey: "",
  secretEnc: "",
  secretHint: "",
};

function cipherKey(): Buffer {
  const secret = process.env.AUTH_SECRET || "goda-frame-dev-fallback-secret-key-32b";
  return crypto.createHash("sha256").update(secret).digest();
}

function encryptSecret(plain: string): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", cipherKey(), iv);
  const enc = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([iv, tag, enc]).toString("base64");
}

function decryptSecret(payload: string): string {
  const buf = Buffer.from(payload, "base64");
  const iv = buf.subarray(0, 12);
  const tag = buf.subarray(12, 28);
  const data = buf.subarray(28);
  const decipher = crypto.createDecipheriv("aes-256-gcm", cipherKey(), iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(data), decipher.final()]).toString("utf8");
}

function makeHint(s: string): string {
  const t = s.trim();
  if (!t) return "";
  if (t.length <= 8) return "••••" + t.slice(-2);
  return `${t.slice(0, 4)}••••${t.slice(-4)}`;
}

const g = globalThis as unknown as { __godaTurnstile?: { at: number; v: TurnstileStored } };

async function readStored(fresh = false): Promise<TurnstileStored> {
  if (!fresh && g.__godaTurnstile && Date.now() - g.__godaTurnstile.at < 30_000) return g.__godaTurnstile.v;
  let v = DEFAULT_TS;
  try {
    const r = await one<{ v: string }>("SELECT v FROM settings WHERE k = 'turnstile'");
    if (r) v = { ...DEFAULT_TS, ...JSON.parse(r.v) };
  } catch {}
  g.__godaTurnstile = { at: Date.now(), v };
  return v;
}

export async function getTurnstilePublic(fresh = false): Promise<TurnstilePublic> {
  const s = await readStored(fresh);
  const envSite = (process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || process.env.TURNSTILE_SITE_KEY || "").trim();
  const envSecret = (process.env.TURNSTILE_SECRET_KEY || "").trim();
  const siteKey = s.siteKey || envSite;
  const hasSecret = Boolean(s.secretEnc || envSecret);
  const enabled = Boolean((s.enabled && siteKey && hasSecret) || (!s.siteKey && envSite && envSecret));
  return {
    enabled,
    siteKey,
    hasSecret,
    secretHint: s.secretHint || (envSecret ? makeHint(envSecret) : ""),
  };
}

export async function saveTurnstile(input: { enabled: boolean; siteKey: string; secretKey?: string }): Promise<TurnstilePublic> {
  const cur = await readStored(true);
  const cleanSecret = input.secretKey?.trim();
  const next: TurnstileStored = {
    enabled: input.enabled,
    siteKey: input.siteKey.trim(),
    secretEnc: cleanSecret ? encryptSecret(cleanSecret) : cur.secretEnc,
    secretHint: cleanSecret ? makeHint(cleanSecret) : cur.secretHint,
  };
  await run(
    "INSERT INTO settings (k, v, updated_at) VALUES ('turnstile', ?, ?) ON CONFLICT (k) DO UPDATE SET v = EXCLUDED.v, updated_at = EXCLUDED.updated_at",
    [JSON.stringify(next), Date.now()],
  );
  g.__godaTurnstile = { at: Date.now(), v: next };
  return getTurnstilePublic(true);
}

/** Verifies a Cloudflare Turnstile token server-side when Turnstile is enabled. */
export async function verifyTurnstile(token: string | undefined, ip: string): Promise<{ ok: boolean; error?: string }> {
  const s = await readStored();
  const envSite = (process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || process.env.TURNSTILE_SITE_KEY || "").trim();
  const envSecret = (process.env.TURNSTILE_SECRET_KEY || "").trim();
  const siteKey = s.siteKey || envSite;

  let secret = "";
  if (s.secretEnc) {
    try {
      secret = decryptSecret(s.secretEnc);
    } catch {}
  } else if (envSecret) {
    secret = envSecret;
  }

  const active = Boolean((s.enabled && siteKey && secret) || (!s.siteKey && envSite && envSecret));
  if (!active) return { ok: true };

  if (!token || token.trim().length < 10) {
    return { ok: false, error: "Vui lòng chờ xác thực bảo mật Cloudflare hoàn tất rồi thử lại." };
  }

  try {
    const form = new URLSearchParams();
    form.set("secret", secret);
    form.set("response", token.trim());
    if (ip && ip !== "local") form.set("remoteip", ip);

    const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: form.toString(),
      signal: AbortSignal.timeout(8_000),
    });
    if (!res.ok) return { ok: false, error: "Không thể xác thực Cloudflare Turnstile, vui lòng thử lại." };
    const data = (await res.json()) as { success?: boolean };
    if (!data.success) {
      return { ok: false, error: "Xác thực chống bot không hợp lệ hoặc đã hết hạn. Vui lòng thử lại." };
    }
    return { ok: true };
  } catch {
    return { ok: false, error: "Lỗi kết nối máy chủ xác thực bảo mật, vui lòng thử lại." };
  }
}
