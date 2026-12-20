import { z } from "zod";
import { apiAdmin, handle, ok, HttpError } from "@/lib/api";
import { audit } from "@/lib/db";
import { getTurnstilePublic, saveTurnstile } from "@/lib/turnstile";

const schema = z.object({
  enabled: z.boolean(),
  siteKey: z.string().trim().max(120),
  secretKey: z.string().trim().max(200).optional(),
});

export const GET = handle(async () => {
  await apiAdmin();
  return ok(await getTurnstilePublic(true));
});

export const PUT = handle(async (req: Request) => {
  const a = await apiAdmin();
  if (a.role !== "superadmin") throw new HttpError(403, "Chỉ Super Admin được cấu hình chống bot");
  const body = schema.parse(await req.json());
  const saved = await saveTurnstile(body);
  await audit(a.id, "admin.turnstile.update", saved.enabled ? "enabled" : "disabled");
  return ok(saved);
});
