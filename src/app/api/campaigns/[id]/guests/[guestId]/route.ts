import { z } from "zod";
import { apiUser, handle, ok, HttpError } from "@/lib/api";
import { isAdmin } from "@/lib/auth";
import { getCampaignById } from "@/lib/campaigns";
import { deleteGuest, getAutomation, getGuestById, updateGuest } from "@/lib/guests";
import { sendGuestCardEmail } from "@/lib/mailer";
import { readAsset } from "@/lib/storage";
import { appUrl } from "@/lib/url";

type Ctx = { params: Promise<{ id: string; guestId: string }> };

async function guard(id: string, guestId: string) {
  const user = await apiUser();
  const c = await getCampaignById(id);
  if (!c) throw new HttpError(404, "Không tìm thấy chiến dịch");
  if (c.owner_id !== user.id && !isAdmin(user)) throw new HttpError(403, "Không có quyền");
  const g = await getGuestById(guestId);
  if (!g || g.campaign_id !== c.id) throw new HttpError(404, "Không tìm thấy khách mời");
  return { user, c, g };
}

const patchSchema = z.object({
  name: z.string().trim().max(120).optional(),
  email: z.string().trim().max(160).optional(),
  photoUrl: z.string().trim().max(600).optional(),
  fields: z.record(z.string(), z.string()).optional(),
  overrides: z
    .object({
      scale: z.number().min(0.4).max(3).optional(),
      dx: z.number().min(-600).max(600).optional(),
      dy: z.number().min(-600).max(600).optional(),
      rotate: z.number().min(-45).max(45).optional(),
      fontScale: z.number().min(0.5).max(1.8).optional(),
    })
    .optional(),
  cardUrl: z.string().max(600).optional(),
  status: z.enum(["pending", "rendered", "emailed", "failed"]).optional(),
});

export const PATCH = handle(async (req: Request, { params }: Ctx) => {
  const { id, guestId } = await params;
  await guard(id, guestId);
  const body = patchSchema.parse(await req.json());
  const guest = await updateGuest(guestId, body);
  return ok({ guest });
});

export const DELETE = handle(async (_req: Request, { params }: Ctx) => {
  const { id, guestId } = await params;
  await guard(id, guestId);
  await deleteGuest(guestId);
  return ok({ ok: true });
});

/** Sends or resends the personalized card email to this specific guest. */
export const POST = handle(async (_req: Request, { params }: Ctx) => {
  const { id, guestId } = await params;
  const { c, g } = await guard(id, guestId);
  if (!g.email) throw new HttpError(400, "Khách mời này chưa có địa chỉ Email");
  if (!g.card_url) throw new HttpError(400, "Chưa tạo ảnh thiệp cho khách mời này — hãy bấm Tạo thiệp trước");

  const auto = await getAutomation(c.id);
  const origin = await appUrl();
  const absCardUrl = g.card_url.startsWith("/") ? `${origin}${g.card_url}` : g.card_url;
  const selfEditUrl = `${origin}/f/${c.slug}`;

  // Fetch card buffer to attach directly to the email
  let cardBuffer: Buffer | undefined;
  let cardMime: string | undefined;
  try {
    if (g.card_url.startsWith("/api/files/")) {
      const a = await readAsset(g.card_url.replace("/api/files/", ""));
      if (a) {
        cardBuffer = a.buf;
        cardMime = a.mime;
      }
    } else if (/^https:\/\//i.test(g.card_url)) {
      const res = await fetch(g.card_url, { signal: AbortSignal.timeout(10_000) });
      if (res.ok) {
        cardBuffer = Buffer.from(await res.arrayBuffer());
        cardMime = res.headers.get("content-type")?.split(";")[0] || "image/png";
      }
    }
  } catch {}

  try {
    await sendGuestCardEmail({
      campaignId: c.id,
      useSystemMail: auto.useSystemMail,
      to: g.email,
      guestName: g.name,
      campaignTitle: c.title,
      cardUrl: absCardUrl,
      selfEditUrl,
      subjectTemplate: auto.emailSubject,
      bodyTemplate: auto.emailBody,
      cardBuffer,
      cardMime,
    });
    const updated = await updateGuest(g.id, { status: "emailed", emailError: null, emailedAt: Date.now() });
    return ok({ ok: true, guest: updated });
  } catch (e) {
    const msg = (e as Error).message || "Gửi email thất bại";
    await updateGuest(g.id, { status: "failed", emailError: msg });
    throw new HttpError(500, msg);
  }
});
