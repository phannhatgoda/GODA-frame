import { z } from "zod";
import { apiAdmin, handle, ok, HttpError } from "@/lib/api";
import { audit } from "@/lib/db";
import { getSystemMailPublic, saveMailConfig, sendTestMail } from "@/lib/mailer";

const saveSchema = z.object({
  enabled: z.boolean(),
  provider: z.enum(["smtp", "resend"]),
  fromName: z.string().trim().max(80),
  fromEmail: z.string().trim().max(120),
  smtpHost: z.string().trim().max(120).optional(),
  smtpPort: z.number().int().min(1).max(65535).optional(),
  smtpSecure: z.boolean().optional(),
  smtpUser: z.string().trim().max(120).optional(),
  smtpPass: z.string().max(200).optional(),
  resendKey: z.string().max(200).optional(),
});

const testSchema = z.object({ to: z.string().trim().email("Email nhận thử không hợp lệ") });

export const GET = handle(async () => {
  await apiAdmin();
  return ok(await getSystemMailPublic());
});

export const PUT = handle(async (req: Request) => {
  const a = await apiAdmin();
  if (a.role !== "superadmin") throw new HttpError(403, "Chỉ Super Admin được cấu hình Email hệ thống");
  const body = saveSchema.parse(await req.json());
  const saved = await saveMailConfig("mail_system", body);
  await audit(a.id, "admin.mail.update", `${saved.provider}:${saved.enabled}`);
  return ok(saved);
});

export const POST = handle(async (req: Request) => {
  const a = await apiAdmin();
  if (a.role !== "superadmin") throw new HttpError(403, "Chỉ Super Admin được gửi thử Email hệ thống");
  const { to } = testSchema.parse(await req.json());
  await sendTestMail("mail_system", to);
  return ok({ ok: true, message: `Đã gửi email kiểm tra thành công tới ${to}` });
});
