import "server-only";
import Anthropic from "@anthropic-ai/sdk";

export type AiProvider = "gemini" | "groq" | "anthropic" | "none";
export type ImageProvider = "gemini" | "huggingface" | "pollinations";

export function getAiStatus(): {
  provider: AiProvider;
  imageProvider: ImageProvider;
  hasVision: boolean;
  label: string;
} {
  const provider: AiProvider = process.env.GEMINI_API_KEY
    ? "gemini"
    : process.env.GROQ_API_KEY
      ? "groq"
      : process.env.ANTHROPIC_API_KEY
        ? "anthropic"
        : "none";

  const imageProvider: ImageProvider = process.env.GEMINI_API_KEY
    ? "gemini"
    : process.env.HF_TOKEN
      ? "huggingface"
      : "pollinations";

  const label =
    provider === "gemini"
      ? "Google Gemini AI"
      : provider === "groq"
        ? "Groq Llama AI"
        : provider === "anthropic"
          ? "Anthropic Claude"
          : "Chế độ mặc định (chưa gắn API key)";

  return { provider, imageProvider, hasVision: provider !== "none", label };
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
}

/**
 * Multi-provider structured JSON completion (supports Vision when `image` is provided).
 * Auto-selects: Google Gemini (free tier) -> Groq (free tier) -> Anthropic Claude.
 */
export async function aiJson<T>(args: AiJsonArgs): Promise<{ data: T | null; provider: AiProvider }> {
  // 1. Google Gemini (free tier at aistudio.google.com) — best for Vietnamese + Vision
  if (process.env.GEMINI_API_KEY) {
    try {
      const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";
      const parts: Array<Record<string, unknown>> = [];
      if (args.image) {
        parts.push({ inlineData: { mimeType: args.image.mediaType, data: args.image.base64 } });
      }
      parts.push({ text: args.user });

      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(process.env.GEMINI_API_KEY)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: args.system }] },
            contents: [{ role: "user", parts }],
            generationConfig: {
              responseMimeType: "application/json",
              temperature: 0.35,
            },
          }),
          signal: AbortSignal.timeout(25_000),
        },
      );
      if (res.ok) {
        const j = (await res.json()) as { candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }> };
        const txt = j.candidates?.[0]?.content?.parts?.map((p) => p.text || "").join("") || "";
        if (txt) return { data: extractJson(txt) as T, provider: "gemini" };
      } else {
        console.warn("Gemini error", res.status, await res.text().catch(() => ""));
      }
    } catch (e) {
      console.warn("Gemini call failed:", e);
    }
  }

  // 2. Groq (free tier at console.groq.com) — ultra fast Llama 4 Scout (Vision) / Llama 3.3 70B (Text)
  if (process.env.GROQ_API_KEY) {
    try {
      const model = args.image
        ? process.env.GROQ_VISION_MODEL || "meta-llama/llama-4-scout-17b-16e-instruct"
        : process.env.GROQ_MODEL || "llama-3.3-70b-versatile";

      const userContent = args.image
        ? [
            { type: "image_url", image_url: { url: `data:${args.image.mediaType};base64,${args.image.base64}` } },
            { type: "text", text: args.user },
          ]
        : args.user;

      const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${process.env.GROQ_API_KEY}`,
        },
        body: JSON.stringify({
          model,
          temperature: 0.35,
          response_format: { type: "json_object" },
          messages: [
            { role: "system", content: args.system + " Luôn trả về duy nhất 1 JSON object hợp lệ." },
            { role: "user", content: userContent },
          ],
        }),
        signal: AbortSignal.timeout(25_000),
      });
      if (res.ok) {
        const j = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
        const txt = j.choices?.[0]?.message?.content || "";
        if (txt) return { data: extractJson(txt) as T, provider: "groq" };
      } else {
        console.warn("Groq error", res.status, await res.text().catch(() => ""));
      }
    } catch (e) {
      console.warn("Groq call failed:", e);
    }
  }

  // 3. Anthropic Claude
  if (process.env.ANTHROPIC_API_KEY) {
    try {
      const client = new Anthropic();
      const content: Anthropic.MessageParam["content"] = args.image
        ? [
            { type: "image", source: { type: "base64", media_type: args.image.mediaType, data: args.image.base64 } },
            { type: "text", text: args.user },
          ]
        : args.user;
      const res = await client.messages.create({
        model: "claude-sonnet-4-5",
        max_tokens: 1800,
        system: args.system + " Trả về duy nhất 1 JSON object hợp lệ, không giải thích thêm.",
        messages: [{ role: "user", content }],
      });
      const block = res.content.find((x) => x.type === "text");
      if (block && block.type === "text") {
        return { data: extractJson(block.text) as T, provider: "anthropic" };
      }
    } catch (e) {
      console.warn("Anthropic call failed:", e);
    }
  }

  return { data: null, provider: "none" };
}

/**
 * Real AI Artwork Generator for decorative event frames & invitations.
 * Priority: Google Gemini Image -> Hugging Face FLUX -> Pollinations.ai FLUX (100% free, zero-key!).
 */
export async function generateAiArtwork(opts: {
  visualPrompt: string;
  width: number;
  height: number;
}): Promise<{ dataUrl: string; provider: ImageProvider }> {
  // 1. Google Gemini native image generation
  if (process.env.GEMINI_API_KEY) {
    try {
      const model = process.env.GEMINI_IMAGE_MODEL || "gemini-2.5-flash-image";
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(process.env.GEMINI_API_KEY)}`,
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
      console.warn("Gemini image gen failed:", e);
    }
  }

  // 2. Hugging Face FLUX.1-schnell (free tier with HF_TOKEN)
  if (process.env.HF_TOKEN) {
    try {
      const res = await fetch("https://router.huggingface.co/hf-inference/models/black-forest-labs/FLUX.1-schnell", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${process.env.HF_TOKEN}`,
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
      console.warn("HF image gen failed:", e);
    }
  }

  // 3. Pollinations.ai FLUX (100% FREE, no API key needed)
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
