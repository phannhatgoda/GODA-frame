import { handle, ok, HttpError } from "@/lib/api";
import { rateLimit } from "@/lib/ratelimit";
import { getCampaignById } from "@/lib/campaigns";
import { createGuest, getAutomation, updateGuest } from "@/lib/guests";
import { renderGuestCardServer } from "@/lib/serverCard";
import { sendGuestCardEmail } from "@/lib/mailer";
import { appUrl } from "@/lib/url";

type Ctx = { params: Promise<{ id: string }> };

function pickField(payload: Record<string, unknown>, mappedCol: string, fallbackRe: RegExp): string {
  if (mappedCol && payload[mappedCol] !== undefined && payload[mappedCol] !== null) {
    return String(payload[mappedCol]).trim();
  }
  for (const [k, v] of Object.entries(payload)) {
    if (v !== undefined && v !== null && fallbackRe.test(k.toLowerCase())) {
      return String(v).trim();
    }
  }
  return "";
}

/**
 * Real-time Webhook for Google Form (Apps Script), GODA Form, Zapier, Make, n8n.
 * Authenticated via `?secret=<webhookSecret>` or `x-goda-secret` header.
 * Automatically creates the guest, renders their personalized PNG card on the server,
 * uploads it to R2/storage, and sends the email if `autoEmailOnWebhook` is enabled!
 */
export const POST = handle(async (req: Request, { params }: Ctx) => {
  rateLimit(req, "guest-webhook", 60, 60_000);
  const { id } = await params;
  const c = await getCampaignById(id);
  if (!c || c.status === "deleted") throw new HttpError(404, "Không tìm thấy chiến dịch");

  const auto = await getAutomation(c.id);
  const qSecret = new URL(req.url).searchParams.get("secret") || req.headers.get("x-goda-secret") || "";
  if (!qSecret || qSecret !== auto.webhookSecret) {
    throw new HttpError(401, "Webhook secret không hợp lệ");
  }

  const raw = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const name = pickField(raw, auto.mapping.nameCol, /^(name|full_?name|họ.*tên|tên)/i);
  const email = pickField(raw, auto.mapping.emailCol, /^(email|e-mail|mail)/i).toLowerCase();
  const photoUrl = pickField(raw, auto.mapping.photoCol, /(photo|avatar|image|ảnh|chân dung)/i);

  const fields: Record<string, string> = {};
  for (const tf of c.config.texts) {
    const mapped = auto.mapping.textCols[tf.id] || "";
    let val = mapped && raw[mapped] !== undefined ? String(raw[mapped]).trim() : "";
    if (!val && raw.fields && typeof raw.fields === "object") {
      val = String((raw.fields as Record<string, unknown>)[tf.id] || "").trim();
    }
    if (!val && c.config.texts[0]?.id === tf.id) val = name;
    if (val) fields[tf.id] = val;
  }

  const displayName = name || Object.values(fields).find(Boolean) || email || "Khách mời";
  let guest = await createGuest({
    campaignId: c.id,
    name: displayName,
    email,
    photoUrl,
    fields,
    source: "webhook",
  });

  // Render personalized card PNG on server & save to R2/storage
  let cardBuffer: Buffer | undefined;
  let cardMime: string | undefined;
  try {
    const rendered = await renderGuestCardServer(c, guest);
    cardBuffer = rendered.buf;
    cardMime = rendered.mime;
    guest = (await updateGuest(guest.id, { cardUrl: rendered.url, status: "rendered" })) || guest;
  } catch (e) {
    console.warn("[webhook render failed]:", (e as Error).message);
  }

  // Auto-send email if enabled & guest has email & card is ready
  let emailed = false;
  if (auto.autoEmailOnWebhook && guest.email && guest.card_url) {
    const origin = await appUrl();
    const absCardUrl = guest.card_url.startsWith("/") ? `${origin}${guest.card_url}` : guest.card_url;
    try {
      await sendGuestCardEmail({
        campaignId: c.id,
        useSystemMail: auto.useSystemMail,
        to: guest.email,
        guestName: guest.name,
        campaignTitle: c.title,
        cardUrl: absCardUrl,
        selfEditUrl: `${origin}/f/${c.slug}`,
        subjectTemplate: auto.emailSubject,
        bodyTemplate: auto.emailBody,
        cardBuffer,
        cardMime,
      });
      guest = (await updateGuest(guest.id, { status: "emailed", emailError: null, emailedAt: Date.now() })) || guest;
      emailed = true;
    } catch (e) {
      await updateGuest(guest.id, { status: "failed", emailError: (e as Error).message });
    }
  }

  return ok({ ok: true, guest, emailed }, 201);
});
