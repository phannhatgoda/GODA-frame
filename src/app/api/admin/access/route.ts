import { z } from "zod";
import { apiAdmin, handle, ok, HttpError } from "@/lib/api";
import { audit } from "@/lib/db";
import { saveAccess } from "@/lib/site";

const schema = z.object({
  allowSignup: z.boolean().optional(),
  signupMode: z.enum(["open", "approval", "closed"]).optional(),
  message: z.string().trim().max(300).optional(),
  pendingMessage: z.string().trim().max(400).optional(),
  pendingContactUrl: z.string().trim().max(500).optional(),
  trialEnabled: z.boolean().optional(),
  trialPlan: z.string().trim().max(60).optional(),
  trialDays: z.number().int().min(1).max(365).optional(),
  fallbackPlan: z.string().trim().max(60).optional(),
});

export const PUT = handle(async (req: Request) => {
  const a = await apiAdmin();
  if (a.role !== "superadmin") throw new HttpError(403, "Chỉ Super Admin được thay đổi");
  const v = schema.parse(await req.json());
  const saved = await saveAccess(v);
  await audit(a.id, `admin.access.${saved.signupMode}`, undefined, {
    signupMode: saved.signupMode,
    trialEnabled: saved.trialEnabled,
    trialPlan: saved.trialPlan,
    trialDays: saved.trialDays,
  });
  return ok(saved);
});
