import "server-only";
import crypto from "crypto";
import { one, run } from "./db";

export interface R2StoredConfig {
  enabled: boolean;
  accountId: string;
  endpoint: string; // optional override; defaults to https://<accountId>.r2.cloudflarestorage.com
  bucket: string;
  accessKeyId: string;
  secretEnc: string; // AES-256-GCM encrypted secretAccessKey
  secretHint: string;
  publicUrl: string; // optional public CDN / r2.dev URL
  prefix: string; // e.g. "uploads/"
}

export interface R2RuntimeConfig extends Omit<R2StoredConfig, "secretEnc"> {
  secretAccessKey: string;
}

export type R2PublicConfig = Omit<R2StoredConfig, "secretEnc"> & { hasSecret: boolean };

const DEFAULT_R2: R2StoredConfig = {
  enabled: false,
  accountId: "",
  endpoint: "",
  bucket: "",
  accessKeyId: "",
  secretEnc: "",
  secretHint: "",
  publicUrl: "",
  prefix: "uploads/",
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

const g = globalThis as unknown as { __godaR2?: { at: number; v: R2StoredConfig } };

async function readStored(fresh = false): Promise<R2StoredConfig> {
  if (!fresh && g.__godaR2 && Date.now() - g.__godaR2.at < 15_000) return g.__godaR2.v;
  let v = DEFAULT_R2;
  try {
    const r = await one<{ v: string }>("SELECT v FROM settings WHERE k = 'r2_storage'");
    if (r) v = { ...DEFAULT_R2, ...JSON.parse(r.v) };
  } catch {}
  g.__godaR2 = { at: Date.now(), v };
  return v;
}

export async function getR2Public(): Promise<R2PublicConfig> {
  const s = await readStored(true);
  return {
    enabled: s.enabled,
    accountId: s.accountId,
    endpoint: s.endpoint,
    bucket: s.bucket,
    accessKeyId: s.accessKeyId,
    secretHint: s.secretHint,
    hasSecret: Boolean(s.secretEnc),
    publicUrl: s.publicUrl,
    prefix: s.prefix,
  };
}

export async function getR2Runtime(fresh = false): Promise<R2RuntimeConfig | null> {
  const s = await readStored(fresh);
  if (!s.enabled || !s.bucket || !s.accessKeyId || !s.secretEnc) return null;
  const endpoint = (s.endpoint || (s.accountId ? `https://${s.accountId}.r2.cloudflarestorage.com` : "")).replace(/\/+$/, "");
  if (!endpoint) return null;
  try {
    const secretAccessKey = decryptSecret(s.secretEnc);
    if (!secretAccessKey) return null;
    return {
      enabled: s.enabled,
      accountId: s.accountId,
      endpoint,
      bucket: s.bucket,
      accessKeyId: s.accessKeyId,
      secretAccessKey,
      secretHint: s.secretHint,
      publicUrl: s.publicUrl.replace(/\/+$/, ""),
      prefix: s.prefix ? (s.prefix.endsWith("/") ? s.prefix : s.prefix + "/") : "",
    };
  } catch {
    return null;
  }
}

export async function saveR2Config(input: {
  enabled: boolean;
  accountId: string;
  endpoint?: string;
  bucket: string;
  accessKeyId: string;
  secretAccessKey?: string;
  publicUrl?: string;
  prefix?: string;
}): Promise<R2PublicConfig> {
  const cur = await readStored(true);
  const newSecret = input.secretAccessKey?.trim();
  const next: R2StoredConfig = {
    enabled: input.enabled,
    accountId: input.accountId.trim(),
    endpoint: (input.endpoint || "").trim().replace(/\/+$/, ""),
    bucket: input.bucket.trim(),
    accessKeyId: input.accessKeyId.trim(),
    secretEnc: newSecret ? encryptSecret(newSecret) : cur.secretEnc,
    secretHint: newSecret ? makeHint(newSecret) : cur.secretHint,
    publicUrl: (input.publicUrl || "").trim().replace(/\/+$/, ""),
    prefix: (input.prefix ?? "uploads/").trim().replace(/^\/+/, ""),
  };
  await run(
    "INSERT INTO settings (k, v, updated_at) VALUES ('r2_storage', ?, ?) ON CONFLICT (k) DO UPDATE SET v = EXCLUDED.v, updated_at = EXCLUDED.updated_at",
    [JSON.stringify(next), Date.now()],
  );
  g.__godaR2 = { at: Date.now(), v: next };
  return getR2Public();
}

/* ---------------- Pure-Node AWS Signature V4 for Cloudflare R2 ---------------- */
function sha256Hex(data: Buffer | string): string {
  return crypto.createHash("sha256").update(data).digest("hex");
}
function hmac(key: Buffer | string, data: string): Buffer {
  return crypto.createHmac("sha256", key).update(data).digest();
}

async function r2Fetch(
  cfg: R2RuntimeConfig,
  method: "GET" | "PUT" | "DELETE" | "HEAD",
  objectKey: string,
  body?: Buffer,
  contentType?: string,
): Promise<Response> {
  const cleanKey = objectKey.replace(/^\/+/, "");
  const url = new URL(`${cfg.endpoint}/${encodeURIComponent(cfg.bucket)}/${cleanKey.split("/").map(encodeURIComponent).join("/")}`);
  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, "");
  const dateStamp = amzDate.slice(0, 8);
  const region = "auto";
  const service = "s3";

  const payloadHash = sha256Hex(body ?? "");
  const headers: Record<string, string> = {
    host: url.host,
    "x-amz-content-sha256": payloadHash,
    "x-amz-date": amzDate,
  };
  if (contentType) headers["content-type"] = contentType;

  const sortedKeys = Object.keys(headers).sort();
  const canonicalHeaders = sortedKeys.map((k) => `${k}:${headers[k].trim()}\n`).join("");
  const signedHeaders = sortedKeys.join(";");
  const canonicalRequest = [method, url.pathname, "", canonicalHeaders, signedHeaders, payloadHash].join("\n");

  const scope = `${dateStamp}/${region}/${service}/aws4_request`;
  const stringToSign = ["AWS4-HMAC-SHA256", amzDate, scope, sha256Hex(canonicalRequest)].join("\n");

  const kDate = hmac("AWS4" + cfg.secretAccessKey, dateStamp);
  const kRegion = hmac(kDate, region);
  const kService = hmac(kRegion, service);
  const kSigning = hmac(kService, "aws4_request");
  const signature = crypto.createHmac("sha256", kSigning).update(stringToSign).digest("hex");

  headers["authorization"] = `AWS4-HMAC-SHA256 Credential=${cfg.accessKeyId}/${scope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;

  return fetch(url.toString(), {
    method,
    headers,
    body: body ? new Uint8Array(body) : undefined,
    signal: AbortSignal.timeout(20_000),
  });
}

export async function r2PutObject(cfg: R2RuntimeConfig, key: string, buf: Buffer, contentType: string) {
  const fullKey = `${cfg.prefix}${key}`;
  const res = await r2Fetch(cfg, "PUT", fullKey, buf, contentType);
  if (!res.ok) {
    const txt = await res.text().catch(() => "");
    throw new Error(`R2 upload failed (${res.status}): ${txt.slice(0, 120)}`);
  }
  return fullKey;
}

export async function r2GetObject(cfg: R2RuntimeConfig, key: string): Promise<{ buf: Buffer; mime: string } | null> {
  const fullKey = `${cfg.prefix}${key}`;
  const res = await r2Fetch(cfg, "GET", fullKey);
  if (!res.ok) return null;
  const buf = Buffer.from(await res.arrayBuffer());
  const mime = res.headers.get("content-type") || "application/octet-stream";
  return { buf, mime };
}

export async function testR2Connection(): Promise<{ ok: boolean; message: string }> {
  const s = await readStored(true);
  const endpoint = (s.endpoint || (s.accountId ? `https://${s.accountId}.r2.cloudflarestorage.com` : "")).replace(/\/+$/, "");
  if (!endpoint || !s.bucket || !s.accessKeyId || !s.secretEnc) {
    return { ok: false, message: "Thiếu thông tin Account ID/Endpoint, Bucket, Access Key hoặc Secret Key." };
  }
  let secretAccessKey = "";
  try {
    secretAccessKey = decryptSecret(s.secretEnc);
  } catch {
    return { ok: false, message: "Không giải mã được Secret Key — hãy nhập lại Secret Access Key." };
  }
  const cfg: R2RuntimeConfig = {
    enabled: true,
    accountId: s.accountId,
    endpoint,
    bucket: s.bucket,
    accessKeyId: s.accessKeyId,
    secretAccessKey,
    secretHint: s.secretHint,
    publicUrl: s.publicUrl.replace(/\/+$/, ""),
    prefix: s.prefix ? (s.prefix.endsWith("/") ? s.prefix : s.prefix + "/") : "",
  };

  const probeKey = `${cfg.prefix}_goda_probe_${Date.now()}.txt`;
  const t0 = Date.now();
  try {
    const put = await r2Fetch(cfg, "PUT", probeKey, Buffer.from("goda-frame-r2-ok"), "text/plain");
    if (!put.ok) {
      const err = await put.text().catch(() => "");
      return { ok: false, message: `Lỗi ghi R2 (HTTP ${put.status}): ${err.slice(0, 140)}` };
    }
    const del = await r2Fetch(cfg, "DELETE", probeKey);
    if (!del.ok && del.status !== 204) {
      return { ok: true, message: `Ghi R2 thành công (${Date.now() - t0}ms) · Bucket "${cfg.bucket}" sẵn sàng.` };
    }
    return { ok: true, message: `Kết nối Cloudflare R2 thành công (${Date.now() - t0}ms) · Ghi & xoá thử trên bucket "${cfg.bucket}" OK.` };
  } catch (e) {
    return { ok: false, message: `Không kết nối được R2: ${(e as Error).message}` };
  }
}
