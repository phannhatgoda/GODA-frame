import "server-only";
import { z } from "zod";
import { all, one } from "./db";
import { DEFAULT_DESIGN, DEFAULT_LANDING, TEXT_EFFECTS, TEXT_FX_DEFAULT, defaultConfig, defaultTheme, parseJson, type CampaignPublic, type FrameConfig, type Theme } from "./types";

export interface CampaignRow {
  id: string;
  owner_id: string;
  slug: string;
  type: "avatar" | "invitation";
  title: string;
  status: "draft" | "published" | "archived" | "deleted";
  theme: string;
  config: string;
  created_at: number;
  updated_at: number;
}

export function hydrate(row: CampaignRow): CampaignPublic & { owner_id: string; created_at: number; updated_at: number } {
  const theme = parseJson<Theme>(row.theme, defaultTheme(row.type, row.title));
  theme.design = { ...DEFAULT_DESIGN, ...theme.design };
  theme.landing = { ...DEFAULT_LANDING, ...(theme.landing || {}) };
  theme.companions = Array.isArray(theme.companions) ? theme.companions : [];
  const base = defaultConfig(row.type);
  const cfg = parseJson<FrameConfig>(row.config, base);
  cfg.photo = { ...base.photo, ...cfg.photo };
  cfg.ai = { ...base.ai, ...cfg.ai };
  cfg.texts = (cfg.texts || []).map((t) => ({ ...TEXT_FX_DEFAULT, ...t }));
  return {
    id: row.id,
    slug: row.slug,
    type: row.type,
    title: row.title,
    status: row.status,
    theme,
    config: cfg,
    owner_id: row.owner_id,
    created_at: Number(row.created_at),
    updated_at: Number(row.updated_at),
  };
}

export async function getCampaignById(id: string) {
  const r = await one<CampaignRow>("SELECT * FROM campaigns WHERE id = ?", [id]);
  return r ? hydrate(r) : null;
}

export async function getCampaignBySlug(slug: string) {
  const r = await one<CampaignRow>("SELECT * FROM campaigns WHERE slug = ?", [slug]);
  return r ? hydrate(r) : null;
}

export async function listCampaigns(ownerId: string | null) {
  const rows = ownerId
    ? await all<CampaignRow>("SELECT * FROM campaigns WHERE owner_id = ? AND status <> 'deleted' ORDER BY updated_at DESC", [ownerId])
    : await all<CampaignRow>("SELECT * FROM campaigns ORDER BY updated_at DESC");
  return rows.map(hydrate);
}

const color = z.string().regex(/^#[0-9a-fA-F]{6}$/, "Màu không hợp lệ");
const url = z
  .string()
  .max(500)
  .refine((v) => v === "" || v.startsWith("/") || /^https?:\/\//i.test(v), "Đường dẫn không hợp lệ");
const font = z.enum(["be-vietnam", "inter", "montserrat", "playfair", "lora", "dancing"]);

export const themeSchema = z.object({
  template: z.enum(["aura", "bold", "glass", "festive", "mono", "studio", "paper", "neon", "custom"]),
  primary: color,
  secondary: color.default("#FFD6E7"),
  background: color,
  bgStyle: z.enum(["solid", "gradient", "mesh", "image"]).default("solid"),
  text: color,
  font,
  radius: z.number().min(0).max(40),
  logoUrl: url,
  coverUrl: url,
  headline: z.string().max(140),
  subheadline: z.string().max(400),
  ctaText: z.string().max(40),
  footerText: z.string().max(300),
  links: z.array(z.object({ label: z.string().max(40), url: z.string().max(500).refine((v) => /^(https?:\/\/|mailto:|tel:)/i.test(v), "Link phải bắt đầu bằng https://, mailto: hoặc tel:") })).max(8),
  hashtag: z.string().max(120),
  caption: z.string().max(600),
  showPoweredBy: z.boolean(),
  design: z
    .object({
      surface: z.enum(["auto", "glass", "solid", "outline", "none"]),
      button: z.enum(["auto", "solid", "outline", "pill"]),
      align: z.enum(["auto", "left", "center"]),
      headlineScale: z.number().min(0.7).max(1.6),
      headlineWeight: z.number().min(0).max(900),
      overlay: z.number().min(0).max(90),
      showLogo: z.boolean(), showSub: z.boolean(), showHashtag: z.boolean(), showLinks: z.boolean(), showFooter: z.boolean(),
      customCss: z.string().max(6000).transform(sanitizeCss),
    })
    .default(DEFAULT_DESIGN),
  landing: z
    .object({
      eventDate: z.string().max(40).default(""),
      eventDateLabel: z.string().max(100).default(""),
      eventLocation: z.string().max(160).default(""),
      eventMapUrl: z
        .string()
        .max(500)
        .refine((v) => v === "" || /^https?:\/\//i.test(v), "Link bản đồ phải bắt đầu bằng https://")
        .default(""),
      eventNote: z.string().max(500).default(""),
      ctaBannerLabel: z.string().max(50).default(""),
      ctaBannerUrl: z
        .string()
        .max(500)
        .refine((v) => v === "" || /^(https?:\/\/|mailto:|tel:)/i.test(v), "Link nút hành động không hợp lệ")
        .default(""),
      showCountdown: z.boolean().default(false),
      showLiveCount: z.boolean().default(true),
      showLiveToast: z.boolean().default(true),
      showPublicReport: z.boolean().default(false),
      showQuickShare: z.boolean().default(true),
    })
    .optional()
    .default(DEFAULT_LANDING),
  shareImage: z.enum(["auto", "frame", "cover", "custom"]).default("auto"),
  shareImageUrl: url.default(""),
  tabLabel: z.string().max(30).default(""),
  companions: z.array(z.object({ campaignId: z.string().max(40), label: z.string().max(30) })).max(4).default([]),
});

/** User CSS lives inside a <style> tag: make it impossible to break out or load remote code. */
export function sanitizeCss(css: string) {
  return css
    .replace(/<\/?\s*style/gi, "")
    .replace(/</g, "")
    .replace(/@import[^;]*;?/gi, "")
    .replace(/expression\s*\(/gi, "")
    .replace(/(javascript|vbscript|data)\s*:/gi, "")
    .replace(/url\(\s*(['"]?)(?!https:\/\/|\/)[^)]*\)/gi, "none")
    .slice(0, 6000);
}

const num = z.number().finite();
export const configSchema = z.object({
  frameUrl: url,
  width: z.number().int().min(200).max(4000),
  height: z.number().int().min(200).max(4000),
  photo: z.object({
    enabled: z.boolean(), x: num, y: num, w: num.positive(), h: num.positive(),
    shape: z.enum(["rect", "rounded", "circle"]), layer: z.enum(["below", "above"]),
  }),
  texts: z
    .array(
      z.object({
        id: z.string().max(30), label: z.string().max(60), placeholder: z.string().max(80),
        defaultValue: z.string().max(120), x: num, y: num, maxWidth: num.positive(),
        fontSize: z.number().min(8).max(400), font, color, weight: z.number().min(100).max(900),
        align: z.enum(["left", "center", "right"]), uppercase: z.boolean(), required: z.boolean(),
        effect: z.enum(TEXT_EFFECTS).default("none"), effectColor: color.default("#000000"), gradientTo: color.default("#FF5A1F"),
        intensity: z.number().min(0).max(100).default(50), letterSpacing: z.number().min(-10).max(60).default(0),
        italic: z.boolean().default(false), curve: z.number().min(-100).max(100).default(0),
        guestStyle: z.boolean().default(false), guestColors: z.array(color).max(12).default(TEXT_FX_DEFAULT.guestColors),
      }),
    )
    .max(6),
  ai: z.object({ face: z.boolean(), background: z.boolean(), filters: z.boolean(), caption: z.boolean() }),
  bgFill: color,
  collectNames: z.boolean(),
  publicStats: z.boolean().optional().default(false),
  isCommunity: z.boolean().optional().default(false),
  communityCategory: z.enum(["su-kien", "le-hoi", "thuong-hieu", "thiep-moi", "ca-nhan"]).optional().default("su-kien"),
  format: z.enum(["png", "jpg"]),
});
