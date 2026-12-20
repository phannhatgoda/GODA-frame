import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { listActiveAiKeys, type AiKeyDecrypted, type AiKeyKind } from "./aiKeys";

export type AiProvider = AiKeyKind | "none";
export type ImageProvider = "gemini" | "huggingface" | "pollinations";

interface RuntimeKey {
  kind: AiKeyKind;
  label: string;
  key: string;
  baseUrl: string;
  model: string;
  vision: boolean;
}

/**
 * Merge priority-ordered DB keys for a specific user:
 * 1. Dedicated keys explicitly assigned to `userId` (highest priority).
 * 2. Global shared keys (`userIds` empty) available to all users.
 * 3. Any environment-variable fallbacks.
 * Keys assigned exclusively to OTHER users are never exposed to `userId`.
 */
async function resolveRuntimeKeys(userId?: string): Promise<RuntimeKey[]> {
  const dbKeys = await listActiveAiKeys();
  const toRuntime = (k: AiKeyDecrypted): RuntimeKey => ({
    kind: k.kind,
    label: k.label,
    key: k.key,
    baseUrl: k.baseUrl,
    model: k.model,
    vision: k.vision,
  });

  const dedicated = userId
    ? dbKeys.filter((k) => Array.isArray(k.userIds) && k.userIds.length > 0 && k.userIds.includes(userId)).map(toRuntime)
    : [];
  const shared = dbKeys.filter((k) => !k.userIds || k.userIds.length === 0).map(toRuntime);
  const list: RuntimeKey[] = [...dedicated, ...shared];

  if (process.env.GEMINI_API_KEY) {
    list.push({
      kind: "gemini",
      label: "Gemini (Env)",
      key: process.env.GEMINI_API_KEY,
      baseUrl: "",
      model: process.env.GEMINI_MODEL || "gemini-2.5-flash",
      vision: true,
    });
  }
  if (process.env.GROQ_API_KEY) {
    list.push({
      kind: "groq",
      label: "Groq (Env)",
      key: process.env.GROQ_API_KEY,
      baseUrl: "https://api.groq.com/openai/v1",
      model: process.env.GROQ_MODEL || "llama-3.3-70b-versatile",
      vision: true,
    });
  }
  if (process.env.ANTHROPIC_API_KEY) {
    list.push({
      kind: "anthropic",
      label: "Claude (Env)",
      key: process.env.ANTHROPIC_API_KEY,
      baseUrl: "",
      model: "claude-sonnet-4-5",
      vision: true,
    });
  }
  if (process.env.HF_TOKEN) {
    list.push({
      kind: "huggingface",
      label: "Hugging Face (Env)",
      key: process.env.HF_TOKEN,
      baseUrl: "",
      model: "black-forest-labs/FLUX.1-schnell",
      vision: false,
    });
  }
  return list;
}

export async function getAiStatus(userId?: string): Promise<{
  provider: AiProvider;
  imageProvider: ImageProvider;
  hasVision: boolean;
  activeCount: number;
  label: string;
}> {
  const keys = await resolveRuntimeKeys(userId);
  const llmKeys = keys.filter((k) => k.kind !== "huggingface");
  const first = llmKeys[0];
  const hasGemini = keys.some((k) => k.kind === "gemini");
  const hasHf = keys.some((k) => k.kind === "huggingface");

  const imageProvider: ImageProvider = hasGemini ? "gemini" : hasHf ? "huggingface" : "pollinations";
  const hasVision = llmKeys.some((k) => k.vision);

  const label = first
    ? llmKeys.length > 1
      ? `${first.label} (+${llmKeys.length - 1} dự phòng)`
      : first.label
    : "Chưa gắn khoá AI";

  return {
    provider: first?.kind ?? "none",
    imageProvider,
    hasVision,
    activeCount: keys.length,
    label,
  };
}

function extractJson(raw: string): unknown {
  const cleaned = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start >= 0 && end > start) {
      return JSON.parse(cleaned.slice(start, end + 1));
    }
    throw new Error("AI returned invalid JSON");
  }
}

export interface AiJsonArgs {
  system: string;
  user: string;
  image?: { mediaType: "image/png" | "image/jpeg" | "image/webp"; base64: string };
  userId?: string;
}

const groqVisionCache = new Map<string, { at: number; models: string[] }>();

async function discoverGroqVisionModels(base: string, apiKey: string): Promise<string[]> {
  const hit = groqVisionCache.get(apiKey);
  if (hit && Date.now() - hit.at < 600_000) return hit.models;
  try {
    const res = await fetch(`${base}/models`, {
      headers: { Authorization: `Bearer ${apiKey}` },
      signal: AbortSignal.timeout(8_000),
    });
    if (!res.ok) return [];
    const j = (await res.json()) as { data?: Array<{ id?: string }> };
    const found = (j.data || [])
      .map((m) => m.id || "")
      .filter((id) => /vision|llama-4-scout|llama-4-maverick/i.test(id));
    groqVisionCache.set(apiKey, { at: Date.now(), models: found });
    return found;
  } catch {
    return [];
  }
}

async function callSingleProvider(k: RuntimeKey, args: AiJsonArgs): Promise<unknown> {
  if (k.kind === "gemini") {
    const model = k.model || "gemini-2.5-flash";
    const parts: Array<Record<string, unknown>> = [];
    if (args.image) {
      parts.push({ inlineData: { mimeType: args.image.mediaType, data: args.image.base64 } });
    }
    parts.push({ text: args.user });

    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(k.key)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: args.system }] },
          contents: [{ role: "user", parts }],
          generationConfig: { responseMimeType: "application/json", temperature: 0.35 },
        }),
        signal: AbortSignal.timeout(25_000),
      },
    );
    if (!res.ok) {
      const txt = await res.text().catch(() => "");
      throw new Error(`Gemini ${res.status}: ${txt.slice(0, 140)}`);
    }
    const j = (await res.json()) as { candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }> };
    const txt = j.candidates?.[0]?.content?.parts?.map((p) => p.text || "").join("") || "";
    if (!txt) throw new Error("Gemini returned empty text");
    return extractJson(txt);
  }

  if (k.kind === "groq" || k.kind === "openai") {
    const base = (k.baseUrl || (k.kind === "groq" ? "https://api.groq.com/openai/v1" : "https://api.openai.com/v1")).replace(/\/+$/, "");
    const primaryModel = k.model || (k.kind === "groq" ? "llama-3.3-70b-versatile" : "gpt-4o-mini");

    // For Groq Vision requests: dynamically discover any vision-capable model available on the user's Groq account
    // so text-only primary models (like openai/gpt-oss-120b) automatically fall back to a real Vision model.
    const discoveredVision = args.image && k.kind === "groq" ? await discoverGroqVisionModels(base, k.key) : [];
    const modelsToTry =
      args.image && k.kind === "groq"
        ? [...new Set([...discoveredVision, primaryModel])]
        : [primaryModel];

    const userContent = args.image
      ? [
          { type: "image_url", image_url: { url: `data:${args.image.mediaType};base64,${args.image.base64}` } },
          { type: "text", text: args.user },
        ]
      : args.user;

    let lastErr = "";
    for (const model of modelsToTry) {
      const payload: Record<string, unknown> = {
        model,
        temperature: 0.35,
        messages: [
          { role: "system", content: args.system + " Luôn trả về duy nhất 1 JSON object hợp lệ, không viết thêm giải thích." },
          { role: "user", content: userContent },
        ],
      };
      // Groq & several OpenAI-compatible Vision models reject response_format when image_url is present
      if (!args.image) {
        payload.response_format = { type: "json_object" };
      }

      const res = await fetch(`${base}/chat/completions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${k.key}`,
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(25_000),
      });
      if (!res.ok) {
        const txt = await res.text().catch(() => "");
        lastErr = `${k.label} (${model}) ${res.status}: ${txt.slice(0, 140)}`;
        continue;
      }
      const j = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
      const txt = j.choices?.[0]?.message?.content || "";
      if (!txt) {
        lastErr = `${k.label} (${model}) returned empty response`;
        continue;
      }
      return extractJson(txt);
    }
    throw new Error(lastErr || `${k.label} failed`);
  }

  if (k.kind === "anthropic") {
    const client = new Anthropic({ apiKey: k.key });
    const content: Anthropic.MessageParam["content"] = args.image
      ? [
          { type: "image", source: { type: "base64", media_type: args.image.mediaType, data: args.image.base64 } },
          { type: "text", text: args.user },
        ]
      : args.user;
    const res = await client.messages.create({
      model: k.model || "claude-sonnet-4-5",
      max_tokens: 1800,
      system: args.system + " Trả về duy nhất 1 JSON object hợp lệ, không giải thích thêm.",
      messages: [{ role: "user", content }],
    });
    const block = res.content.find((x) => x.type === "text");
    if (!block || block.type !== "text") throw new Error("Claude returned empty response");
    return extractJson(block.text);
  }

  throw new Error("Unsupported LLM provider");
}

/**
 * Multi-key, multi-provider structured JSON completion with automatic priority failover.
 * Tries Key #1 -> Key #2 -> Key #3... down the admin's priority list!
 */
export async function aiJson<T>(args: AiJsonArgs): Promise<{ data: T | null; provider: string }> {
  const allKeys = await resolveRuntimeKeys(args.userId);
  const candidates = allKeys.filter((k) => {
    if (k.kind === "huggingface") return false;
    if (args.image && !k.vision) return false;
    return true;
  });

  for (const k of candidates) {
    try {
      const data = (await callSingleProvider(k, args)) as T;
      return { data, provider: k.label };
    } catch (e) {
      console.warn(`[AI failover] ${k.label} failed, trying next key:`, (e as Error).message);
    }
  }
  return { data: null, provider: "none" };
}

/**
 * Live 1-click connection test for a single key in /admin/ai.
 */
export async function testAiKey(k: AiKeyDecrypted): Promise<{ ok: boolean; message: string }> {
  if (k.kind === "huggingface") {
    try {
      const res = await fetch("https://huggingface.co/api/whoami-v2", {
        headers: { Authorization: `Bearer ${k.key}` },
        signal: AbortSignal.timeout(10_000),
      });
      if (!res.ok) return { ok: false, message: `Token không hợp lệ (HTTP ${res.status})` };
      const j = (await res.json()) as { name?: string };
      return { ok: true, message: `Kết nối thành công · Tài khoản HF: ${j.name || "OK"}` };
    } catch (e) {
      return { ok: false, message: (e as Error).message };
    }
  }

  try {
    const t0 = Date.now();
    await callSingleProvider(k, {
      system: "Trả về JSON ngắn {\"ok\": true}",
      user: "Kiểm tra kết nối",
    });
    return { ok: true, message: `Kết nối thành công (${Date.now() - t0}ms) · Model ${k.model}` };
  } catch (e) {
    return { ok: false, message: (e as Error).message };
  }
}

/**
 * Real AI Artwork Generator with multi-key priority failover:
 * All enabled Gemini keys -> All enabled Hugging Face keys -> Pollinations.ai FLUX (100% free).
 */
export async function generateAiArtwork(opts: {
  visualPrompt: string;
  width: number;
  height: number;
  userId?: string;
}): Promise<{ dataUrl: string; provider: ImageProvider }> {
  const keys = await resolveRuntimeKeys(opts.userId);

  // 1. Try all enabled Gemini keys in priority order
  for (const k of keys.filter((x) => x.kind === "gemini")) {
    try {
      const model = process.env.GEMINI_IMAGE_MODEL || "gemini-2.5-flash-image";
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(k.key)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts: [{ text: opts.visualPrompt }] }],
            generationConfig: { responseModalities: ["IMAGE"] },
          }),
          signal: AbortSignal.timeout(40_000),
        },
      );
      if (res.ok) {
        const j = (await res.json()) as {
          candidates?: Array<{
            content?: { parts?: Array<{ inlineData?: { mimeType?: string; data?: string } }> };
          }>;
        };
        const imgPart = j.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data);
        if (imgPart?.inlineData?.data) {
          const mime = imgPart.inlineData.mimeType || "image/png";
          return { dataUrl: `data:${mime};base64,${imgPart.inlineData.data}`, provider: "gemini" };
        }
      }
    } catch (e) {
      console.warn(`[Image AI failover] ${k.label} failed:`, (e as Error).message);
    }
  }

  // 2. Try all enabled Hugging Face keys in priority order
  for (const k of keys.filter((x) => x.kind === "huggingface")) {
    try {
      const model = k.model || "black-forest-labs/FLUX.1-schnell";
      const res = await fetch(`https://router.huggingface.co/hf-inference/models/${model}`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${k.key}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ inputs: opts.visualPrompt }),
        signal: AbortSignal.timeout(40_000),
      });
      if (res.ok) {
        const buf = Buffer.from(await res.arrayBuffer());
        const mime = res.headers.get("content-type") || "image/jpeg";
        return { dataUrl: `data:${mime};base64,${buf.toString("base64")}`, provider: "huggingface" };
      }
    } catch (e) {
      console.warn(`[Image AI failover] ${k.label} failed:`, (e as Error).message);
    }
  }

  // 3. Pollinations.ai FLUX (100% FREE, zero-key fallback)
  const w = opts.height > opts.width ? 832 : 1024;
  const h = opts.height > opts.width ? 1040 : 1024;
  const seed = Math.floor(Math.random() * 999999);
  const url = `https://image.pollinations.ai/prompt/${encodeURIComponent(opts.visualPrompt)}?width=${w}&height=${h}&seed=${seed}&nologo=true&model=flux`;
  const res = await fetch(url, { signal: AbortSignal.timeout(45_000) });
  if (!res.ok) throw new Error("Dịch vụ tạo ảnh AI đang bận, vui lòng thử lại sau vài giây.");
  const buf = Buffer.from(await res.arrayBuffer());
  const mime = res.headers.get("content-type")?.split(";")[0] || "image/jpeg";
  return { dataUrl: `data:${mime};base64,${buf.toString("base64")}`, provider: "pollinations" };
}
