import { z } from "zod";
import { apiAdmin, handle, ok, HttpError } from "@/lib/api";
import { audit } from "@/lib/db";
import { addAiKey, listAiKeysPublic } from "@/lib/aiKeys";

const addSchema = z.object({
  kind: z.enum(["gemini", "groq", "openai", "anthropic", "huggingface"]),
  label: z.string().trim().max(50).optional(),
  key: z.string().trim().min(6, "Khoá API không hợp lệ").max(400),
  baseUrl: z.string().trim().max(300).optional(),
  model: z.string().trim().max(120).optional(),
  vision: z.boolean().optional(),
  userIds: z.array(z.string().max(60)).max(200).optional(),
});

export const GET = handle(async () => {
  await apiAdmin();
  const items = await listAiKeysPublic();
  const envProviders = [
    process.env.GEMINI_API_KEY && "GEMINI_API_KEY",
    process.env.GROQ_API_KEY && "GROQ_API_KEY",
    process.env.HF_TOKEN && "HF_TOKEN",
    process.env.ANTHROPIC_API_KEY && "ANTHROPIC_API_KEY",
  ].filter(Boolean) as string[];
  return ok({ items, envProviders });
});

export const POST = handle(async (req: Request) => {
  const a = await apiAdmin();
  if (a.role !== "superadmin") throw new HttpError(403, "Chỉ Super Admin được quản lý khoá AI");
  const body = addSchema.parse(await req.json());
  const item = await addAiKey(body);
  await audit(a.id, "admin.ai_key.add", `${item.kind}:${item.label}`);
  const items = await listAiKeysPublic();
  return ok({ item, items }, 201);
});
