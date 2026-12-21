import { handle, ok, HttpError } from "@/lib/api";
import { audit, one, run } from "@/lib/db";
import { getPlans } from "@/lib/plans";
import { getSite } from "@/lib/site";

function parsePriceVnd(price: string): number {
  const digits = (price || "").replace(/[^\d]/g, "");
  return digits ? Number(digits) : 0;
}

/**
 * SePay Payment Webhook — receives incoming bank transfer notifications from my.sepay.vn
 * and automatically upgrades the customer's plan when the transfer content matches
 * `<PREFIX> <PLAN_ID> <USER_ID>` and amount >= plan price.
 *
 * Configure in SePay Dashboard → Webhooks:
 *   URL: https://frame.goda.media/api/webhooks/sepay
 *   Auth: API Key -> set SEPAY_WEBHOOK_KEY in Vercel Environment Variables
 */
export const POST = handle(async (req: Request) => {
  const expectedKey = (process.env.SEPAY_WEBHOOK_KEY || "").trim();
  if (expectedKey) {
    const auth = req.headers.get("authorization") || "";
    const provided = auth.replace(/^Apikey\s+/i, "").trim();
    if (provided !== expectedKey) throw new HttpError(401, "Invalid SePay API Key");
  }

  const body = (await req.json().catch(() => ({}))) as {
    id?: number | string;
    transferType?: string;
    transferAmount?: number;
    content?: string;
    description?: string;
    referenceCode?: string;
  };

  if (body.transferType && body.transferType !== "in") {
    return ok({ success: true, ignored: "outgoing" });
  }

  const text = `${body.content || ""} ${body.description || ""}`.toUpperCase();
  const amount = Number(body.transferAmount || 0);
  if (!text.trim() || amount <= 0) return ok({ success: true, ignored: "empty" });

  const [site, plans] = await Promise.all([getSite(true), getPlans(true)]);
  const pricingSec = site.home.sections.find((s) => s.type === "pricing");
  const prefix = ((pricingSec && pricingSec.type === "pricing" ? pricingSec.sepayPrefix : "GODA") || "GODA")
    .replace(/[^A-Z0-9]/gi, "")
    .toUpperCase();

  // Match `<PREFIX> <PLAN_ID> <USER_ID>` (flexible spacing/separators from banks)
  const re = new RegExp(`${prefix}[\\s\\-_]*([A-Z0-9]+)[\\s\\-_]+([A-Z0-9_-]{6,20})`, "i");
  const m = text.match(re);
  if (!m) return ok({ success: true, ignored: "no_match" });

  const planCode = m[1].toLowerCase();
  const userIdRaw = m[2];
  const targetPlan = plans.find((p) => p.id.replace(/[^a-z0-9]/gi, "").toLowerCase() === planCode);
  if (!targetPlan) return ok({ success: true, ignored: "plan_not_found" });

  const requiredAmount = parsePriceVnd(targetPlan.price);
  if (requiredAmount > 0 && amount < requiredAmount) {
    return ok({ success: true, ignored: "insufficient_amount", requiredAmount, amount });
  }

  // Case-insensitive match because bank memos uppercase transfer descriptions
  const user = await one<{ id: string; email: string }>(
    "SELECT id, email FROM users WHERE UPPER(id) = UPPER(?) LIMIT 1",
    [userIdRaw],
  );
  if (!user) return ok({ success: true, ignored: "user_not_found" });

  await run("UPDATE users SET plan = ? WHERE id = ?", [targetPlan.id, user.id]);
  await audit(user.id, "sepay.plan.upgrade", targetPlan.id, {
    amount,
    ref: body.referenceCode || body.id || "",
  });

  return ok({ success: true, upgraded: { userId: user.id, plan: targetPlan.id, amount } });
});
