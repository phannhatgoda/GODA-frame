import "server-only";
import crypto from "crypto";
import { nanoid } from "nanoid";
import { one, run } from "./db";

export type AiKeyKind = "gemini" | "groq" | "openai" | "anthropic" | "huggingface";

export interface AiKeyStored {
  id: string;
  kind: AiKeyKind;
  label: string;
  hint: string;
  enc: string; // base64(iv[12] + tag[16] + ciphertext)
  baseUrl: string;
  model: string;
  vision: boolean;
  enabled: boolean;
  /** Empty / undefined = shared globally for all users. Non-empty = dedicated only to these user IDs. */
  userIds?: string[];
  createdAt: number;
}

export interface AiKeyDecrypted extends Omit<AiKeyStored, "enc"> {
  key: string;
}

export type AiKeyPublic = Omit<AiKeyStored, "enc">;

export const DEFAULT_MODELS: Record<AiKeyKind, { model: string; baseUrl: string; vision: boolean; label: string }> = {
  gemini: { model: "gemini-2.5-flash", baseUrl: "", vision: true, label: "Google Gemini" },
  groq: { model: "llama-3.3-70b-versatile", baseUrl: "https://api.groq.com/openai/v1", vision: false, label: "Groq" },
  openai: { model: "gpt-4o-mini", baseUrl: "https://openrouter.ai/api/v1", vision: true, label: "OpenAI / OpenRouter" },
  anthropic: { model: "claude-sonnet-4-5", baseUrl: "", vision: true, label: "Anthropic Claude" },
  huggingface: { model: "black-forest-labs/FLUX.1-schnell", baseUrl: "", vision: false, label: "Hugging Face (Tạo ảnh)" },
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

function makeHint(key: string): string {
  const t = key.trim();
  if (t.length <= 8) return "••••" + t.slice(-2);
  return `${t.slice(0, 4)}••••${t.slice(-4)}`;
}

const g = globalThis as unknown as { __godaAiKeys?: { at: number; v: AiKeyStored[] } };

async function readStored(fresh = false): Promise<AiKeyStored[]> {
  if (!fresh && g.__godaAiKeys && Date.now() - g.__godaAiKeys.at < 15_000) return g.__godaAiKeys.v;
  let v: AiKeyStored[] = [];
  try {
    const r = await one<{ v: string }>("SELECT v FROM settings WHERE k = 'ai_keys'");
    if (r) {
      const parsed = JSON.parse(r.v);
      if (Array.isArray(parsed)) v = parsed as AiKeyStored[];
    }
  } catch {
    // DB unreachable or empty
  }
  g.__godaAiKeys = { at: Date.now(), v };
  return v;
}

async function writeStored(items: AiKeyStored[]) {
  await run(
    "INSERT INTO settings (k, v, updated_at) VALUES ('ai_keys', ?, ?) ON CONFLICT (k) DO UPDATE SET v = EXCLUDED.v, updated_at = EXCLUDED.updated_at",
    [JSON.stringify(items), Date.now()],
  );
  g.__godaAiKeys = { at: Date.now(), v: items };
}

export async function listAiKeysPublic(): Promise<AiKeyPublic[]> {
  const items = await readStored(true);
  return items.map((x) => ({
    id: x.id,
    kind: x.kind,
    label: x.label,
    hint: x.hint,
    baseUrl: x.baseUrl,
    model: x.model,
    vision: x.vision,
    enabled: x.enabled,
    userIds: Array.isArray(x.userIds) ? x.userIds : [],
    createdAt: x.createdAt,
  }));
}

export async function listActiveAiKeys(): Promise<AiKeyDecrypted[]> {
  const items = await readStored();
  const out: AiKeyDecrypted[] = [];
  for (const x of items) {
    if (!x.enabled) continue;
    try {
      const key = decryptSecret(x.enc);
      if (key) {
        out.push({
          id: x.id,
          kind: x.kind,
          label: x.label,
          hint: x.hint,
          baseUrl: x.baseUrl,
          model: x.model,
          vision: x.vision,
          enabled: x.enabled,
          userIds: Array.isArray(x.userIds) ? x.userIds : [],
          createdAt: x.createdAt,
          key,
        });
      }
    } catch {
      // Skip keys that fail decryption (e.g. if AUTH_SECRET changed)
    }
  }
  return out;
}

export async function getDecryptedAiKeyById(id: string): Promise<AiKeyDecrypted | null> {
  const items = await readStored(true);
  const x = items.find((item) => item.id === id);
  if (!x) return null;
  try {
    return {
      id: x.id,
      kind: x.kind,
      label: x.label,
      hint: x.hint,
      baseUrl: x.baseUrl,
      model: x.model,
      vision: x.vision,
      enabled: x.enabled,
      createdAt: x.createdAt,
      key: decryptSecret(x.enc),
    };
  } catch {
    return null;
  }
}

export async function addAiKey(input: {
  kind: AiKeyKind;
  label?: string;
  key: string;
  baseUrl?: string;
  model?: string;
  vision?: boolean;
  userIds?: string[];
}): Promise<AiKeyPublic> {
  const items = await readStored(true);
  const def = DEFAULT_MODELS[input.kind];
  const rawKey = input.key.trim();
  const cleanUsers = Array.isArray(input.userIds) ? [...new Set(input.userIds.map((u) => u.trim()).filter(Boolean))] : [];
  const rec: AiKeyStored = {
    id: nanoid(10),
    kind: input.kind,
    label: (input.label || "").trim() || `${def.label} #${items.filter((x) => x.kind === input.kind).length + 1}`,
    hint: makeHint(rawKey),
    enc: encryptSecret(rawKey),
    baseUrl: (input.baseUrl ?? def.baseUrl).trim().replace(/\/+$/, ""),
    model: (input.model || "").trim() || def.model,
    vision: input.vision ?? def.vision,
    enabled: true,
    userIds: cleanUsers,
    createdAt: Date.now(),
  };
  await writeStored([...items, rec]);
  return {
    id: rec.id,
    kind: rec.kind,
    label: rec.label,
    hint: rec.hint,
    baseUrl: rec.baseUrl,
    model: rec.model,
    vision: rec.vision,
    enabled: rec.enabled,
    userIds: rec.userIds,
    createdAt: rec.createdAt,
  };
}

export async function updateAiKey(
  id: string,
  patch: { label?: string; model?: string; baseUrl?: string; vision?: boolean; enabled?: boolean; userIds?: string[]; move?: "up" | "down" },
): Promise<AiKeyPublic[]> {
  const items = [...(await readStored(true))];
  const idx = items.findIndex((x) => x.id === id);
  if (idx < 0) return listAiKeysPublic();

  if (patch.move === "up" && idx > 0) {
    [items[idx - 1], items[idx]] = [items[idx], items[idx - 1]];
  } else if (patch.move === "down" && idx < items.length - 1) {
    [items[idx + 1], items[idx]] = [items[idx], items[idx + 1]];
  } else {
    const cur = items[idx];
    items[idx] = {
      ...cur,
      ...(patch.label !== undefined ? { label: patch.label.trim() || cur.label } : {}),
      ...(patch.model !== undefined ? { model: patch.model.trim() || cur.model } : {}),
      ...(patch.baseUrl !== undefined ? { baseUrl: patch.baseUrl.trim().replace(/\/+$/, "") } : {}),
      ...(patch.vision !== undefined ? { vision: patch.vision } : {}),
      ...(patch.enabled !== undefined ? { enabled: patch.enabled } : {}),
      ...(patch.userIds !== undefined ? { userIds: [...new Set(patch.userIds.map((u) => u.trim()).filter(Boolean))] } : {}),
    };
  }
  await writeStored(items);
  return listAiKeysPublic();
}

export async function deleteAiKey(id: string): Promise<AiKeyPublic[]> {
  const items = (await readStored(true)).filter((x) => x.id !== id);
  await writeStored(items);
  return listAiKeysPublic();
}
