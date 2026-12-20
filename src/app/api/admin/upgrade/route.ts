import { apiAdmin, handle, ok, HttpError } from "@/lib/api";
import { audit } from "@/lib/db";
import { getSite, saveSite } from "@/lib/site";
import { upgradeSchema } from "@/lib/siteTypes";

export const PUT = handle(async (req: Request) => {
  const a = await apiAdmin();
  if (a.role !== "superadmin") throw new HttpError(403, "Chỉ Super Admin được cấu hình nâng cấp gói");
  const upgrade = upgradeSchema.parse(await req.json());
  const site = await getSite(true);
  await saveSite({ ...site, upgrade });
  await audit(a.id, "admin.upgrade.update", upgrade.mode);
  return ok({ upgrade });
});
