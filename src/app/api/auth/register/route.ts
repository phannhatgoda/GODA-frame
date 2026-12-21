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
  const isFirstOrAdmin = Number(count?.c || 0) === 0 || (adminEmail !== "" && body.email === adminEmail);
  const access = await getAccess(true);
  if (access.signupMode === "closed" && !isFirstOrAdmin) {
    throw new HttpError(403, access.message);
  }
  const isSuper = adminEmail ? adminEmail === body.email : Number(count?.c || 0) === 0;
  const needsApproval = !isSuper && !isFirstOrAdmin && access.signupMode === "approval";

  const id = nanoid(12);
  const now = Date.now();
  const basePlan = await defaultPlanId();
  let assignedPlan = isSuper ? "business" : basePlan;
  let planExpiresAt: number | null = null;
  let planIsTrial = false;
  const fallbackPlan = access.fallbackPlan || basePlan;

  // Apply trial immediately only when auto-activated (for approval mode, trial starts when Admin approves)
  if (!isSuper && !needsApproval && access.trialEnabled && access.trialPlan && access.trialDays > 0) {
    assignedPlan = access.trialPlan;
    planExpiresAt = now + access.trialDays * 86_400_000;
    planIsTrial = true;
  }

  await run(
    "INSERT INTO users (id,email,name,org_name,password_hash,role,status,plan,plan_expires_at,plan_is_trial,fallback_plan,features,created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)",
    [
      id,
      body.email,
      body.name,
      body.orgName || null,
      await hashPassword(body.password),
      isSuper ? "superadmin" : "user",
      needsApproval ? "pending" : "active",
      assignedPlan,
      planExpiresAt,
      planIsTrial,
      fallbackPlan,
      "{}",
      now,
    ],
  );
  await audit(id, needsApproval ? "user.register.pending" : "user.register", id, {
    email: body.email,
    plan: assignedPlan,
    trial: planIsTrial,
  });

  if (needsApproval) {
    return ok({
      ok: true,
      pending: true,
      message: access.pendingMessage,
      contactUrl: access.pendingContactUrl || "",
    });
  }

  await createSession(id);
  return ok({ ok: true, redirect: isSuper ? "/admin" : "/dashboard" });
});
