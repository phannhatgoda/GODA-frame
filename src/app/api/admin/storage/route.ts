import { z } from "zod";
import { apiAdmin, handle, ok, HttpError } from "@/lib/api";
import { audit } from "@/lib/db";
import { getR2Public, saveR2Config, testR2Connection } from "@/lib/r2";

const schema = z.object({
  enabled: z.boolean(),
  accountId: z.string().trim().max(120),
  endpoint: z.string().trim().max(300).optional(),
  bucket: z.string().trim().max(120),
  accessKeyId: z.string().trim().max(160),
  secretAccessKey: z.string().trim().max(300).optional(),
  publicUrl: z.string().trim().max(300).optional(),
  prefix: z.string().trim().max(80).optional(),
});

export const GET = handle(async () => {
  await apiAdmin();
  return ok({ config: await getR2Public() });
});

export const PUT = handle(async (req: Request) => {
  const a = await apiAdmin();
  if (a.role !== "superadmin") throw new HttpError(403, "Chỉ Super Admin được cấu hình lưu trữ R2");
  const body = schema.parse(await req.json());
  const config = await saveR2Config(body);
  await audit(a.id, "admin.r2.update", body.enabled ? `enabled:${body.bucket}` : "disabled");
  return ok({ config });
});

export const POST = handle(async () => {
  const a = await apiAdmin();
  if (a.role !== "superadmin") throw new HttpError(403, "Chỉ Super Admin được kiểm tra kết nối R2");
  const result = await testR2Connection();
  return ok(result);
});
