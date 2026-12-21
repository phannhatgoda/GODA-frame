import "server-only";
import { z } from "zod";
import { one, run } from "./db";
import { configSchema } from "./campaigns";
import { DEFAULT_STARTER_TEMPLATES, type CommunityStarter } from "./communityStarters";

const color = z.string().regex(/^#[0-9a-fA-F]{6}$/);
const url = z
  .string()
  .min(1, "Vui lòng tải ảnh mẫu thiết kế")
  .max(500)
  .refine((v) => v.startsWith("/") || /^https:\/\//i.test(v), "Đường dẫn ảnh không hợp lệ");

export const starterItemSchema = z.object({
  id: z.string().min(1).max(60),
  title: z.string().trim().min(2, "Tên mẫu tối thiểu 2 ký tự").max(120),
  type: z.enum(["avatar", "invitation"]),
  category: z.enum(["su-kien", "le-hoi", "thuong-hieu", "thiep-moi", "ca-nhan"]),
  badge: z.string().trim().max(40).default("Mẫu thiết kế"),
  frameUrl: url,
  width: z.number().int().min(200).max(4000).default(1024),
  height: z.number().int().min(200).max(4000).default(1024),
  photoSlot: z
    .object({
      enabled: z.boolean(),
      x: z.number(),
      y: z.number(),
      w: z.number().positive(),
      h: z.number().positive(),
      shape: z.enum(["rect", "rounded", "circle"]),
      layer: z.enum(["below", "above"]),
    })
    .optional(),
  defaultTexts: configSchema.shape.texts.optional(),
  hashtag: z.string().max(120).default(""),
  primary: color.default("#FF5A1F"),
  secondary: color.default("#FFD6E7"),
  background: color.default("#FFF7F2"),
  text: color.default("#17120E"),
  template: z.enum(["aura", "bold", "glass", "festive", "mono", "studio", "paper", "neon", "custom"]).default("aura"),
  visible: z.boolean().default(true),
});

export const starterListSchema = z.array(starterItemSchema).max(60);

const g = globalThis as unknown as {
  __godaStarters?: { at: number; items: CommunityStarter[] };
};

export async function getStarterTemplates(opts: { fresh?: boolean; includeHidden?: boolean } = {}): Promise<CommunityStarter[]> {
  let items: CommunityStarter[];
  if (!opts.fresh && g.__godaStarters && Date.now() - g.__godaStarters.at < 30_000) {
    items = g.__godaStarters.items;
  } else {
    items = DEFAULT_STARTER_TEMPLATES;
    try {
      const r = await one<{ v: string }>("SELECT v FROM settings WHERE k = 'starter_templates'");
      if (r) {
        const parsed = starterListSchema.safeParse(JSON.parse(r.v));
        if (parsed.success) items = parsed.data;
      }
    } catch {}
    g.__godaStarters = { at: Date.now(), items };
  }
  return opts.includeHidden ? items : items.filter((x) => x.visible !== false);
}

export async function saveStarterTemplates(list: CommunityStarter[]) {
  const valid = starterListSchema.parse(list);
  await run(
    "INSERT INTO settings (k, v, updated_at) VALUES ('starter_templates', ?, ?) ON CONFLICT (k) DO UPDATE SET v = EXCLUDED.v, updated_at = EXCLUDED.updated_at",
    [JSON.stringify(valid), Date.now()],
  );
  g.__godaStarters = { at: Date.now(), items: valid };
  return valid;
}
