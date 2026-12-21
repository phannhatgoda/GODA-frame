import { z } from "zod";
import { nanoid } from "nanoid";
import { one, run, audit } from "@/lib/db";
import { apiUser, handle, ok, HttpError } from "@/lib/api";
import { defaultConfig, defaultTheme, TEMPLATE_PRESETS, TEMPLATES } from "@/lib/types";
import { configSchema } from "@/lib/campaigns";
import { slugify, withSuffix } from "@/lib/slug";

const hexColor = z.string().regex(/^#[0-9a-fA-F]{6}$/);

const schema = z.object({
  type: z.enum(["avatar", "invitation"]),
  title: z.string().trim().min(2, "Tên chiến dịch tối thiểu 2 ký tự").max(100),
  template: z.enum(["aura", "bold", "glass", "festive", "mono", "studio", "paper", "neon", "custom"]).optional(),
  themePatch: z
    .object({
      primary: hexColor.optional(),
      secondary: hexColor.optional(),
      background: hexColor.optional(),
      text: hexColor.optional(),
      font: z.enum(["be-vietnam", "inter", "montserrat", "playfair", "lora", "dancing"]).optional(),
      bgStyle: z.enum(["solid", "gradient", "mesh", "image"]).optional(),
      headline: z.string().max(160).optional(),
      subheadline: z.string().max(300).optional(),
      ctaText: z.string().max(60).optional(),
      hashtag: z.string().max(100).optional(),
      caption: z.string().max(400).optional(),
    })
    .optional(),
  frameUrl: z.string().max(500).optional(),
  frameWidth: z.number().int().min(100).max(4000).optional(),
  frameHeight: z.number().int().min(100).max(4000).optional(),
  photoSlot: z
    .object({
      enabled: z.boolean(),
      x: z.number(),
      y: z.number(),
      w: z.number(),
      h: z.number(),
      shape: z.enum(["rect", "rounded", "circle"]),
      layer: z.enum(["below", "above"]),
    })
    .optional(),
  defaultTexts: configSchema.shape.texts.optional(),
});

export const POST = handle(async (req: Request) => {
  const user = await apiUser();
  const body = schema.parse(await req.json());
  const count = await one<{ c: number }>("SELECT COUNT(*) AS c FROM campaigns WHERE owner_id = ? AND status <> 'deleted'", [user.id]);
  if (Number(count?.c || 0) >= user.perms.maxCampaigns)
    throw new HttpError(403, `Gói hiện tại cho phép tối đa ${user.perms.maxCampaigns} chiến dịch. Liên hệ quản trị để nâng cấp.`);
  if (body.type === "invitation" && !user.perms.invitation) throw new HttpError(403, "Tài khoản chưa được mở tính năng Thiệp mời");

  const theme = defaultTheme(body.type, body.title);
  let tpl = body.template ?? theme.template;
  if (TEMPLATES[tpl].premium && !user.perms.premiumTemplates) tpl = "aura";
  Object.assign(theme, { template: tpl }, TEMPLATE_PRESETS[tpl], body.themePatch ?? {});
  const config = defaultConfig(body.type);
  if (body.frameUrl) config.frameUrl = body.frameUrl;
  if (body.frameWidth) config.width = body.frameWidth;
  if (body.frameHeight) config.height = body.frameHeight;
  if (body.photoSlot) config.photo = body.photoSlot;
  if (body.defaultTexts && body.defaultTexts.length > 0) config.texts = body.defaultTexts;

  const id = nanoid(12);
  const now = Date.now();
  await run(
    "INSERT INTO campaigns (id,owner_id,slug,type,title,status,theme,config,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?)",
    [id, user.id, withSuffix(slugify(body.title)), body.type, body.title, "draft", JSON.stringify(theme), JSON.stringify(config), now, now],
  );
  await audit(user.id, "campaign.create", id);
  return ok({ id }, 201);
});
