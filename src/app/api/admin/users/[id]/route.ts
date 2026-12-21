import { z } from "zod";
import { one, run, audit } from "@/lib/db";
import { apiAdmin, handle, ok, HttpError } from "@/lib/api";
import type { DbUser } from "@/lib/auth";
import { featureSchema } from "@/lib/featureSchema";
import { defaultPlanId, getPlans } from "@/lib/plans";
import { getAccess } from "@/lib/site";

const schema = z.object({
  role: z.enum(["superadmin", "admin", "user"]).optional(),
  status: z.enum(["active", "pending", "suspended"]).optional(),
  plan: z.string().max(60).optional(),
  planExpiresAt: z.number().int().positive().nullable().optional(),
  planIsTrial: z.boolean().optional(),
  fallbackPlan: z.string().max(60).optional(),
  approve: z.boolean().optional(),
  features: featureSchema.partial().optional(),
});

type Ctx = { params: Promise<{ id: string }> };

export const PATCH = handle(async (req: Request, { params }: Ctx) => {
  const actor = await apiAdmin();
  const id = (await params).id;
  const target = await one<DbUser>("SELECT * FROM users WHERE id = ?", [id]);
  if (!target) throw new HttpError(404, "Không tìm thấy người dùng");
  const b = schema.parse(await req.json());

  if (target.role === "superadmin" && actor.role !== "superadmin") throw new HttpError(403, "Chỉ Super Admin mới sửa được tài khoản này");
  if (b.role && b.role !== target.role && actor.role !== "superadmin") throw new HttpError(403, "Chỉ Super Admin được phân quyền");
  if (target.id === actor.id && ((b.role && b.role !== actor.role) || b.status === "suspended" || b.status === "pending"))
    throw new HttpError(400, "Không thể tự hạ quyền hoặc khoá chính mình");

  const allPlans = await getPlans();
  if (b.plan && !allPlans.some((p) => p.id === b.plan)) throw new HttpError(400, "Gói không tồn tại");
  if (b.fallbackPlan && !allPlans.some((p) => p.id === b.fallbackPlan)) throw new HttpError(400, "Gói sau khi hết hạn không tồn tại");
  // never leave the platform without an active Super Admin
  const losingSuper = target.role === "superadmin" && ((b.role && b.role !== "superadmin") || (b.status && b.status !== "active"));
  if (losingSuper) {
    const others = await one<{ n: number }>("SELECT COUNT(*) AS n FROM users WHERE role='superadmin' AND status='active' AND id <> ?", [id]);
    if (!Number(others?.n)) throw new HttpError(400, "Hệ thống cần ít nhất 1 Super Admin đang hoạt động");
  }

  let nextStatus = b.approve ? "active" : (b.status ?? target.status);
  let nextPlan = b.plan ?? target.plan;
  let nextExpiresAt = b.planExpiresAt !== undefined ? b.planExpiresAt : (target.plan_expires_at ? Number(target.plan_expires_at) : null);
  let nextIsTrial = b.planIsTrial !== undefined ? b.planIsTrial : Boolean(target.plan_is_trial);
  let nextFallback = b.fallbackPlan ?? (target.fallback_plan || (await defaultPlanId()));

  // When approving a pending user, start configured trial from NOW (unless Admin explicitly passed plan/expiry)
  const approvingPending = target.status === "pending" && nextStatus === "active";
  if (approvingPending && b.plan === undefined && b.planExpiresAt === undefined) {
    const access = await getAccess(true);
    if (access.trialEnabled && access.trialPlan && access.trialDays > 0 && allPlans.some((p) => p.id === access.trialPlan)) {
      nextPlan = access.trialPlan;
      nextExpiresAt = Date.now() + access.trialDays * 86_400_000;
      nextIsTrial = true;
      nextFallback = access.fallbackPlan || nextFallback;
    }
  }

  await run(
    "UPDATE users SET role=?, status=?, plan=?, plan_expires_at=?, plan_is_trial=?, fallback_plan=?, features=? WHERE id=?",
    [
      b.role ?? target.role,
      nextStatus,
      nextPlan,
      nextExpiresAt,
      nextIsTrial,
      nextFallback,
      b.features ? JSON.stringify(b.features) : target.features,
      id,
    ],
  );
  await audit(actor.id, approvingPending ? "admin.user.approve" : "admin.user.update", id, {
    ...b,
    plan: nextPlan,
    planExpiresAt: nextExpiresAt,
    planIsTrial: nextIsTrial,
  });
  return ok({ ok: true, plan: nextPlan, planExpiresAt: nextExpiresAt, planIsTrial: nextIsTrial });
});

export const DELETE = handle(async (_req: Request, { params }: Ctx) => {
  const actor = await apiAdmin();
  if (actor.role !== "superadmin") throw new HttpError(403, "Chỉ Super Admin được xoá tài khoản");
  const id = (await params).id;
  if (id === actor.id) throw new HttpError(400, "Không thể xoá chính mình");
  await run("DELETE FROM events WHERE campaign_id IN (SELECT id FROM campaigns WHERE owner_id = ?)", [id]);
  await run("DELETE FROM campaigns WHERE owner_id = ?", [id]);
  await run("DELETE FROM assets WHERE owner_id = ?", [id]);
  await run("DELETE FROM users WHERE id = ?", [id]);
  await audit(actor.id, "admin.user.delete", id);
  return ok();
});
