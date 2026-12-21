import { z } from "zod";
import { apiUser, handle, ok, HttpError } from "@/lib/api";
import { isAdmin } from "@/lib/auth";
import { getCampaignById } from "@/lib/campaigns";
import { createGuest, getAutomation, listGuests, saveAutomation, type CampaignAutomation } from "@/lib/guests";
import { getCampaignMailPublic, getSystemMailPublic, saveMailConfig, sendTestMail } from "@/lib/mailer";

type Ctx = { params: Promise<{ id: string }> };

async function guard(id: string) {
  const user = await apiUser();
  const c = await getCampaignById(id);
  if (!c) throw new HttpError(404, "Không tìm thấy chiến dịch");
  if (c.owner_id !== user.id && !isAdmin(user)) throw new HttpError(403, "Không có quyền");
  if (!user.perms.batchAutomation && !isAdmin(user)) {
    throw new HttpError(403, "Tính năng Tự động tạo & gửi thiệp thuộc gói nâng cao.");
  }
  return { user, c };
}

export const GET = handle(async (_req: Request, { params }: Ctx) => {
  const { c } = await guard((await params).id);
  const [guests, automation, campaignMail, systemMail] = await Promise.all([
    listGuests(c.id),
    getAutomation(c.id),
    getCampaignMailPublic(c.id),
    getSystemMailPublic(),
  ]);
  return ok({ guests, automation, campaignMail, systemMailEnabled: systemMail.enabled });
});

const postSchema = z.union([
  z.object({
    mode: z.literal("single"),
    name: z.string().trim().min(1, "Vui lòng nhập tên khách").max(120),
    email: z.string().trim().max(160).optional().default(""),
    photoUrl: z.string().trim().max(600).optional().default(""),
    fields: z.record(z.string(), z.string()).optional().default({}),
  }),
  z.object({
    mode: z.literal("bulk"),
    source: z.enum(["sheet", "csv"]).default("sheet"),
    sheetUrl: z.string().max(600).optional(),
    mapping: z.object({
      nameCol: z.string(),
      emailCol: z.string(),
      photoCol: z.string(),
      textCols: z.record(z.string(), z.string()),
    }),
    rows: z.array(z.record(z.string(), z.string())).min(1).max(500),
  }),
]);

export const POST = handle(async (req: Request, { params }: Ctx) => {
  const { c } = await guard((await params).id);
  const body = postSchema.parse(await req.json());

  if (body.mode === "single") {
    const guest = await createGuest({
      campaignId: c.id,
      name: body.name,
      email: body.email,
      photoUrl: body.photoUrl,
      fields: body.fields,
      source: "manual",
    });
    return ok({ guest, guests: await listGuests(c.id) }, 201);
  }

  // Save confirmed mapping & sheetUrl for future webhook/sync reuse
  const auto = await getAutomation(c.id);
  await saveAutomation(c.id, {
    ...auto,
    sheetUrl: body.sheetUrl ?? auto.sheetUrl,
    mapping: body.mapping,
  });

  const existing = await listGuests(c.id);
  const existingKeys = new Set(existing.map((g) => `${g.email || ""}|${g.name.toLowerCase()}`));
  let added = 0;

  for (const row of body.rows) {
    const name = (body.mapping.nameCol ? row[body.mapping.nameCol] : "")?.trim() || "";
    const email = (body.mapping.emailCol ? row[body.mapping.emailCol] : "")?.trim().toLowerCase() || "";
    const photoUrl = (body.mapping.photoCol ? row[body.mapping.photoCol] : "")?.trim() || "";
    const fields: Record<string, string> = {};
    for (const [tfId, col] of Object.entries(body.mapping.textCols)) {
      if (col && row[col] !== undefined) fields[tfId] = String(row[col]).trim();
    }
    const fallbackName = name || Object.values(fields).find(Boolean) || email;
    if (!fallbackName) continue;
    const dedupe = `${email}|${fallbackName.toLowerCase()}`;
    if (existingKeys.has(dedupe)) continue;
    existingKeys.add(dedupe);

    await createGuest({
      campaignId: c.id,
      name: fallbackName,
      email,
      photoUrl,
      fields,
      source: body.source,
    });
    added++;
  }

  return ok({ added, guests: await listGuests(c.id), automation: await getAutomation(c.id) }, 201);
});

const putSchema = z.object({
  action: z.enum(["save", "test_mail"]).optional().default("save"),
  testTo: z.string().trim().email("Email nhận thử không hợp lệ").optional(),
  automation: z
    .object({
      sheetUrl: z.string().max(600).optional(),
      autoEmailOnWebhook: z.boolean().optional(),
      useSystemMail: z.boolean().optional(),
      emailSubject: z.string().max(180).optional(),
      emailBody: z.string().max(3000).optional(),
      mapping: z
        .object({
          nameCol: z.string(),
          emailCol: z.string(),
          photoCol: z.string(),
          textCols: z.record(z.string(), z.string()),
        })
        .optional(),
    })
    .optional(),
  campaignMail: z
    .object({
      enabled: z.boolean(),
      provider: z.enum(["smtp", "resend"]),
      fromName: z.string().trim().max(80),
      fromEmail: z.string().trim().max(120),
      smtpHost: z.string().trim().max(120).optional(),
      smtpPort: z.number().int().min(1).max(65535).optional(),
      smtpSecure: z.boolean().optional(),
      smtpUser: z.string().trim().max(120).optional(),
      smtpPass: z.string().max(200).optional(),
      resendKey: z.string().max(200).optional(),
    })
    .optional(),
});

export const PUT = handle(async (req: Request, { params }: Ctx) => {
  const { c } = await guard((await params).id);
  const body = putSchema.parse(await req.json());

  if (body.action === "test_mail") {
    if (!body.testTo) throw new HttpError(400, "Vui lòng nhập email nhận thử");
    const auto = await getAutomation(c.id);
    await sendTestMail(auto.useSystemMail ? "mail_system" : `mail_camp:${c.id}`, body.testTo);
    return ok({ ok: true, message: `Đã gửi email kiểm tra thành công tới ${body.testTo}` });
  }

  let auto = await getAutomation(c.id);
  if (body.automation) {
    auto = {
      ...auto,
      ...(body.automation as Partial<CampaignAutomation>),
      mapping: body.automation.mapping ?? auto.mapping,
    };
    await saveAutomation(c.id, auto);
  }
  let mail = await getCampaignMailPublic(c.id);
  if (body.campaignMail) {
    mail = await saveMailConfig(`mail_camp:${c.id}`, body.campaignMail);
  }
  return ok({ automation: auto, campaignMail: mail });
});
