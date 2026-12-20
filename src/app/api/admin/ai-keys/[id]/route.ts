import { z } from "zod";
import { apiAdmin, handle, ok, HttpError } from "@/lib/api";
import { audit } from "@/lib/db";
import { deleteAiKey, getDecryptedAiKeyById, updateAiKey } from "@/lib/aiKeys";
import { testAiKey } from "@/lib/ai";

const patchSchema = z.object({
  label: z.string().trim().max(50).optional(),
  model: z.string().trim().max(120).optional(),
  baseUrl: z.string().trim().max(300).optional(),
  vision: z.boolean().optional(),
  enabled: z.boolean().optional(),
  userIds: z.array(z.string().max(60)).max(200).optional(),
  move: z.enum(["up", "down"]).optional(),
});

export const PATCH = handle(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const a = await apiAdmin();
  if (a.role !== "superadmin") throw new HttpError(403, "Chỉ Super Admin được quản lý khoá AI");
  const { id } = await ctx.params;
  const body = patchSchema.parse(await req.json());
  const items = await updateAiKey(id, body);
  await audit(a.id, "admin.ai_key.update", id);
  return ok({ items });
});

export const POST = handle(async (_req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const a = await apiAdmin();
  if (a.role !== "superadmin") throw new HttpError(403, "Chỉ Super Admin được kiểm tra khoá AI");
  const { id } = await ctx.params;
  const rec = await getDecryptedAiKeyById(id);
  if (!rec) throw new HttpError(404, "Không tìm thấy khoá AI");
  const result = await testAiKey(rec);
  return ok(result);
});

export const DELETE = handle(async (_req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const a = await apiAdmin();
  if (a.role !== "superadmin") throw new HttpError(403, "Chỉ Super Admin được xoá khoá AI");
  const { id } = await ctx.params;
  const items = await deleteAiKey(id);
  await audit(a.id, "admin.ai_key.delete", id);
  return ok({ items });
});
