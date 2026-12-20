import { z } from "zod";
import { nanoid } from "nanoid";
import { one, run, audit } from "@/lib/db";
import { createSession, hashPassword } from "@/lib/auth";
import { handle, ok, HttpError } from "@/lib/api";
import { clientIp, rateLimit } from "@/lib/ratelimit";
import { defaultPlanId } from "@/lib/plans";
import { getAccess } from "@/lib/site";
import { verifyTurnstile } from "@/lib/turnstile";

const schema = z.object({
  name: z.string().trim().min(2, "Vui lòng nhập họ tên").max(80),
  email: z.string().trim().toLowerCase().email("Email không hợp lệ").max(120),
  password: z.string().min(8, "Mật khẩu tối thiểu 8 ký tự").max(128),
  orgName: z.string().trim().max(120).optional().default(""),
  website: z.string().max(200).optional(), // honeypot
  elapsedMs: z.number().optional(),
  cfTurnstileToken: z.string().max(4096).optional(),
});

export const POST = handle(async (req: Request) => {
  rateLimit(req, "register", 5, 10 * 60_000); // max 5 signups / 10 min per IP
  const body = schema.parse(await req.json());

  // Honeypot & instant-submit bot trap
  if (body.website && body.website.trim().length > 0) {
    throw new HttpError(400, "Yêu cầu không hợp lệ");
  }
  if (typeof body.elapsedMs === "number" && body.elapsedMs < 900) {
    throw new HttpError(429, "Thao tác quá nhanh, vui lòng thử lại sau vài giây");
  }

  // Cloudflare Turnstile verification (when enabled by Admin)
  const ts = await verifyTurnstile(body.cfTurnstileToken, clientIp(req));
  if (!ts.ok) throw new HttpError(403, ts.error || "Xác thực chống bot thất bại");

  if (await one("SELECT id FROM users WHERE email = ?", [body.email])) throw new HttpError(409, "Email đã được sử dụng");

  const count = await one<{ c: number }>("SELECT COUNT(*) AS c FROM users");
  const adminEmail = (process.env.ADMIN_EMAIL || "").trim().toLowerCase();
  // signup can be closed by the Super Admin (the very first account and ADMIN_EMAIL always get through)
  const access = await getAccess(true);
  if (!access.allowSignup && Number(count?.c || 0) > 0 && body.email !== adminEmail) throw new HttpError(403, access.message);
  const isSuper = adminEmail ? adminEmail === body.email : Number(count?.c || 0) === 0;

  const id = nanoid(12);
  await run(
    "INSERT INTO users (id,email,name,org_name,password_hash,role,status,plan,features,created_at) VALUES (?,?,?,?,?,?,?,?,?,?)",
    [id, body.email, body.name, body.orgName || null, await hashPassword(body.password), isSuper ? "superadmin" : "user", "active", isSuper ? "business" : await defaultPlanId(), "{}", Date.now()],
  );
  await audit(id, "user.register", id);
  await createSession(id);
  return ok({ ok: true, redirect: isSuper ? "/admin" : "/dashboard" });
});
