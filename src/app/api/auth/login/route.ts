import { z } from "zod";
import { one } from "@/lib/db";
import { createSession, verifyPassword, type DbUser } from "@/lib/auth";
import { handle, ok, HttpError } from "@/lib/api";
import { clientIp, rateLimit, rateLimitByKey } from "@/lib/ratelimit";
import { verifyTurnstile } from "@/lib/turnstile";

const schema = z.object({
  email: z.string().trim().toLowerCase().email("Email không hợp lệ"),
  password: z.string().min(1),
  website: z.string().max(200).optional(),
  cfTurnstileToken: z.string().max(4096).optional(),
});

export const POST = handle(async (req: Request) => {
  rateLimit(req, "login", 10, 5 * 60_000); // 10 attempts / 5 min per IP
  const { email, password, website, cfTurnstileToken } = schema.parse(await req.json());
  if (website && website.trim().length > 0) throw new HttpError(400, "Yêu cầu không hợp lệ");
  rateLimitByKey(`login-email:${email}`, 8, 5 * 60_000); // per-email brute-force guard

  const ts = await verifyTurnstile(cfTurnstileToken, clientIp(req));
  if (!ts.ok) throw new HttpError(403, ts.error || "Xác thực chống bot thất bại");

  const u = await one<DbUser>("SELECT * FROM users WHERE email = ?", [email]);
  if (!u || !(await verifyPassword(password, u.password_hash))) throw new HttpError(401, "Email hoặc mật khẩu không đúng");
  if (u.status === "pending") {
    throw new HttpError(403, "Tài khoản của bạn đang chờ quản trị viên phê duyệt. Vui lòng chờ kích hoạt hoặc liên hệ quản trị viên.");
  }
  if (u.status !== "active") throw new HttpError(403, "Tài khoản đang bị tạm khoá. Liên hệ quản trị viên.");
  await createSession(u.id);
  return ok({ ok: true, redirect: u.role === "user" ? "/dashboard" : "/admin" });
});
