import { z } from "zod";
import { apiAdmin, handle, ok, HttpError } from "@/lib/api";
import { getDecryptedAiKeyById, type AiKeyKind } from "@/lib/aiKeys";

const schema = z.object({
  id: z.string().max(40).optional(),
  kind: z.enum(["gemini", "groq", "openai", "anthropic", "huggingface"]).optional(),
  key: z.string().trim().max(400).optional(),
  baseUrl: z.string().trim().max(300).optional(),
});

async function fetchModelsFor(kind: AiKeyKind, key: string, baseUrl: string): Promise<string[]> {
  if (kind === "gemini") {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(key)}&pageSize=100`,
      { signal: AbortSignal.timeout(12_000) },
    );
    if (!res.ok) {
      const t = await res.text().catch(() => "");
      throw new Error(`Gemini HTTP ${res.status}: ${t.slice(0, 120)}`);
    }
    const j = (await res.json()) as {
      models?: Array<{ name?: string; supportedGenerationMethods?: string[] }>;
    };
    return (j.models || [])
      .filter((m) => m.name && m.supportedGenerationMethods?.includes("generateContent"))
      .map((m) => m.name!.replace(/^models\//, ""))
      .sort();
  }

  if (kind === "groq" || kind === "openai") {
    const base = (baseUrl || (kind === "groq" ? "https://api.groq.com/openai/v1" : "https://api.openai.com/v1")).replace(/\/+$/, "");
    const res = await fetch(`${base}/models`, {
      headers: { Authorization: `Bearer ${key}` },
      signal: AbortSignal.timeout(12_000),
    });
    if (!res.ok) {
      const t = await res.text().catch(() => "");
      throw new Error(`HTTP ${res.status}: ${t.slice(0, 120)}`);
    }
    const j = (await res.json()) as { data?: Array<{ id?: string }> };
    return (j.data || [])
      .map((m) => m.id || "")
      .filter(Boolean)
      .sort();
  }

  if (kind === "anthropic") {
    const res = await fetch("https://api.anthropic.com/v1/models", {
      headers: { "x-api-key": key, "anthropic-version": "2023-06-01" },
      signal: AbortSignal.timeout(12_000),
    });
    if (!res.ok) {
      const t = await res.text().catch(() => "");
      throw new Error(`Anthropic HTTP ${res.status}: ${t.slice(0, 120)}`);
    }
    const j = (await res.json()) as { data?: Array<{ id?: string }> };
    return (j.data || [])
      .map((m) => m.id || "")
      .filter(Boolean)
      .sort();
  }

  return [
    "black-forest-labs/FLUX.1-schnell",
    "black-forest-labs/FLUX.1-dev",
    "stabilityai/stable-diffusion-xl-base-1.0",
  ];
}

export const POST = handle(async (req: Request) => {
  await apiAdmin();
  const body = schema.parse(await req.json());

  let kind: AiKeyKind;
  let key: string;
  let baseUrl: string;

  if (body.id) {
    const saved = await getDecryptedAiKeyById(body.id);
    if (!saved) throw new HttpError(404, "Không tìm thấy khoá AI");
    kind = saved.kind;
    key = saved.key;
    baseUrl = saved.baseUrl;
  } else {
    if (!body.kind || !body.key) throw new HttpError(400, "Hãy dán API Key trước khi lấy danh sách model");
    // If multiple lines pasted, use the first key to fetch models
    const firstKey = body.key
      .split(/\r?\n/)
      .map((s) => s.trim())
      .find((s) => s.length >= 6);
    if (!firstKey) throw new HttpError(400, "API Key không hợp lệ");
    kind = body.kind;
    key = firstKey;
    baseUrl = body.baseUrl || "";
  }

  const models = await fetchModelsFor(kind, key, baseUrl);
  return ok({ models });
});
