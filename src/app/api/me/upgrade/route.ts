import { z } from "zod";
import { apiUser, handle, ok, HttpError } from "@/lib/api";
import { audit, run } from "@/lib/db";
import { getPlans } from "@/lib/plans";
import { getSite } from "@/lib/site";

const schema = z.object({ planId: z.string().min(1).max(40) });

export const POST = handle(async (req: Request) => {
  const user = await apiUser();
  const site = await getSite(true);
  if (site.upgrade.mode !== "auto") {
    throw new HttpError(403, "Chế độ tự động nâng cấp chưa bật. Vui lòng liên hệ quản trị viên.");
  }
  const { planId } = schema.parse(await req.json());
  const plans = await getPlans(true);
  const target = plans.find((p) => p.id === planId);
  if (!target) throw new HttpError(404, "Không tìm thấy gói dịch vụ");

  await run("UPDATE users SET plan = ? WHERE id = ?", [target.id, user.id]);
  await audit(user.id, "user.plan.self_upgrade", target.id);
  return ok({ ok: true, plan: target.id, name: target.name });
});
