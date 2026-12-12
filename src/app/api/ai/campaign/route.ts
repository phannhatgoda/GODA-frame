import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { apiUser, handle, ok } from "@/lib/api";
import { rateLimit } from "@/lib/ratelimit";
import { TEMPLATE_PRESETS, TEMPLATES, type BgStyle, type FontId, type TemplateId } from "@/lib/types";

const TEMPLATE_IDS = ["aura", "bold", "glass", "festive", "mono", "studio", "paper", "neon"] as const;
const FONT_IDS = ["be-vietnam", "inter", "montserrat", "playfair", "lora", "dancing"] as const;
const BG_STYLES = ["solid", "gradient", "mesh"] as const;

const schema = z.object({
  prompt: z.string().trim().min(3, "Nhập mô tả ngắn ít nhất 3 ký tự").max(600),
  mode: z.enum(["create", "refine"]).default("create"),
  current: z
    .object({
      title: z.string().max(120).optional(),
      type: z.enum(["avatar", "invitation"]).optional(),
      headline: z.string().max(160).optional(),
      subheadline: z.string().max(300).optional(),
      hashtag: z.string().max(120).optional(),
      template: z.string().max(30).optional(),
    })
    .optional(),
});

export interface AiCampaignResult {
  title: string;
  type: "avatar" | "invitation";
  template: TemplateId;
  primary: string;
  secondary: string;
  background: string;
  text: string;
  font: FontId;
  bgStyle: BgStyle;
  headline: string;
  subheadline: string;
  ctaText: string;
  hashtag: string;
  caption: string;
  summary: string;
}

function makeHashtag(title: string) {
  const clean = title
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/gi, "d")
    .replace(/[^a-zA-Z0-9\s]/g, " ")
    .trim()
    .split(/\s+/)
    .slice(0, 4)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join("");
  return clean ? `#${clean}` : "#GODAFrame";
}

/** Smart Vietnamese keyword-aware generator so v2 AI works even without ANTHROPIC_API_KEY. */
function smartFallback(
  prompt: string,
  allowInvite: boolean,
  allowPremium: boolean,
  current?: z.infer<typeof schema>["current"],
): AiCampaignResult {
  const p = prompt.toLowerCase();
  const isInvite = allowInvite && /(thiệp|mời|gala|workshop|hội thảo|webinar|lễ cưới|khai trương|invitation)/.test(p);
  const type: "avatar" | "invitation" = current?.type && !/(thiệp|avatar)/.test(p) ? current.type : isInvite ? "invitation" : "avatar";

  let template: TemplateId = "aura";
  if (/(tết|xuân|đỏ|vàng|year end|yep|tất niên|lễ hội|chào xuân)/.test(p)) template = "festive";
  else if (/(gala|sang trọng|vip|đêm tiệc|đen|tối|luxury|studio)/.test(p)) template = allowPremium ? "studio" : "bold";
  else if (/(thiệp|tri ân|cổ điển|thanh lịch|giấy|serif|hội nghị)/.test(p)) template = allowPremium ? "paper" : "aura";
  else if (/(âm nhạc|concert|party|neon|đêm nhạc|sôi động|gen z)/.test(p)) template = allowPremium ? "neon" : "glass";
  else if (/(tối giản|minimal|trắng đen|mono|kiến trúc)/.test(p)) template = "mono";
  else if (/(công nghệ|tech|kick-?off|xanh dương|chuyển đổi số|ai)/.test(p)) template = "bold";
  else if (/(kính|glass|trẻ trung|sáng tạo|tuyển dụng)/.test(p)) template = "glass";

  const preset = { ...TEMPLATE_PRESETS[template] };
  if (/(xanh lá|môi trường|esg|bền vững|green)/.test(p)) {
    preset.primary = "#0F9D74";
    preset.secondary = "#A7F3D0";
    preset.background = "#F0FBF6";
    preset.text = "#0A2A20";
  } else if (/(xanh dương|blue|công nghệ|tech|ngân hàng)/.test(p)) {
    preset.primary = "#2346FF";
    preset.secondary = "#93C5FD";
    preset.background = "#F3F6FF";
    preset.text = "#0B1233";
  } else if (/(hồng|pink|phụ nữ|8\/3|20\/10)/.test(p)) {
    preset.primary = "#D61F69";
    preset.secondary = "#FBCFE8";
    preset.background = "#FFF4F8";
    preset.text = "#2B0A18";
  } else if (/(tím|purple|sáng tạo|innovation)/.test(p)) {
    preset.primary = "#7C3AED";
    preset.secondary = "#DDD6FE";
    preset.background = "#F5F3FF";
    preset.text = "#1E1038";
  }

  const rawTitle = current?.title && p.length < 45 && /(đổi|tối ưu|viết lại|sang|màu|tông)/.test(p)
    ? current.title
    : prompt
        .replace(/^(tạo|làm|thiết kế|chiến dịch|frame|avatar|thiệp mời|cho sự kiện)\s+/i, "")
        .split(/[.,;\n]/)[0]
        .trim()
        .slice(0, 64) || "Sự kiện doanh nghiệp 2026";

  const title = rawTitle.charAt(0).toUpperCase() + rawTitle.slice(1);
  const hashtag = makeHashtag(title);
  const headline = type === "invitation" ? `Trân trọng kính mời · ${title}` : `Cùng khoác màu áo ${title}`;
  const subheadline =
    type === "invitation"
      ? "Nhập tên của bạn để nhận thiệp mời cá nhân hoá và chia sẻ khoảnh khắc tham dự cùng đồng nghiệp."
      : "Tải ảnh chân dung lên — AI tự căn khuôn mặt, tách nền sắc nét chỉ trong 10 giây.";
  const ctaText = type === "invitation" ? "Nhận thiệp mời của tôi" : "Tải ảnh & chia sẻ";
  const caption =
    type === "invitation"
      ? `Hân hạnh đồng hành cùng ${title}! Hẹn gặp mọi người tại sự kiện sắp tới. ${hashtag}`
      : `Đã sẵn sàng bứt phá cùng ${title}! Đổi ngay ảnh đại diện để cùng lan toả tinh thần sự kiện nhé. ${hashtag}`;

  return {
    title,
    type,
    template,
    primary: preset.primary,
    secondary: preset.secondary,
    background: preset.background,
    text: preset.text,
    font: preset.font,
    bgStyle: preset.bgStyle,
    headline,
    subheadline,
    ctaText,
    hashtag,
    caption,
    summary: `Đã tự động thiết lập giao diện ${TEMPLATES[template].name}, bảng màu đồng bộ và bộ nội dung cho "${title}".`,
  };
}

export const POST = handle(async (req: Request) => {
  const user = await apiUser();
  rateLimit(req, `ai-campaign:${user.id}`, 12, 60_000);
  const b = schema.parse(await req.json());
  const allowInvite = user.perms.invitation;
  const allowPremium = user.perms.premiumTemplates;

  const fallback = smartFallback(b.prompt, allowInvite, allowPremium, b.current);
  if (!process.env.ANTHROPIC_API_KEY) {
    return ok({ result: fallback, source: "smart-engine" });
  }

  const allowedTemplates = TEMPLATE_IDS.filter((id) => allowPremium || !TEMPLATES[id].premium);
  const client = new Anthropic();
  try {
    const res = await client.beta.messages.create({
      model: "claude-opus-5-5",
      max_tokens: 1800,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: {
        effort: "low",
        format: {
          type: "json_schema",
          schema: {
            type: "object",
            properties: {
              title: { type: "string" },
              type: { type: "string", enum: allowInvite ? ["avatar", "invitation"] : ["avatar"] },
              template: { type: "string", enum: allowedTemplates },
              primary: { type: "string" },
              secondary: { type: "string" },
              background: { type: "string" },
              text: { type: "string" },
              font: { type: "string", enum: [...FONT_IDS] },
              bgStyle: { type: "string", enum: [...BG_STYLES] },
              headline: { type: "string" },
              subheadline: { type: "string" },
              ctaText: { type: "string" },
              hashtag: { type: "string" },
              caption: { type: "string" },
              summary: { type: "string" },
            },
            required: [
              "title", "type", "template", "primary", "secondary", "background", "text",
              "font", "bgStyle", "headline", "subheadline", "ctaText", "hashtag", "caption", "summary",
            ],
            additionalProperties: false,
          },
        },
      },
      system: [
        "Bạn là Giám đốc sáng tạo cho nền tảng GODA.Frame — tạo trang frame avatar và thiệp mời sự kiện cho doanh nghiệp Việt Nam.",
        "Nhiệm vụ: Từ mô tả ngắn của người dùng, tự động thiết kế trọn bộ cấu hình chiến dịch (tiêu đề, giao diện mẫu, bảng màu hex 6 ký tự tương phản tốt, font, headline ngắn gọn ấn tượng, subheadline hướng dẫn khách, nút CTA, hashtag, và 1 caption mẫu để khách đăng mạng xã hội).",
        "Quy tắc: Mọi màu phải là mã HEX hợp lệ dạng #RRGGBB. Đảm bảo độ tương phản cao giữa background và text. Ngôn ngữ tiếng Việt tự nhiên, hiện đại, chuyên nghiệp.",
      ].join(" "),
      messages: [
        {
          role: "user",
          content: [
            `Chế độ: ${b.mode === "refine" ? "Tinh chỉnh chiến dịch hiện tại" : "Tạo chiến dịch mới"}`,
            b.current ? `Chiến dịch hiện tại: ${JSON.stringify(b.current)}` : "",
            `Yêu cầu của người dùng: ${b.prompt}`,
          ]
            .filter(Boolean)
            .join("\n"),
        },
      ],
    });

    if (res.stop_reason === "refusal") return ok({ result: fallback, source: "smart-engine" });
    const textBlock = res.content.find((x) => x.type === "text");
    if (!textBlock || textBlock.type !== "text") return ok({ result: fallback, source: "smart-engine" });
    const parsed = JSON.parse(textBlock.text) as AiCampaignResult;
    const hex = (v: string, fb: string) => (/^#[0-9a-fA-F]{6}$/.test(v) ? v : fb);
    const tpl: TemplateId = allowedTemplates.includes(parsed.template as (typeof allowedTemplates)[number])
      ? parsed.template
      : fallback.template;

    const result: AiCampaignResult = {
      title: (parsed.title || fallback.title).slice(0, 100),
      type: allowInvite && parsed.type === "invitation" ? "invitation" : "avatar",
      template: tpl,
      primary: hex(parsed.primary, fallback.primary),
      secondary: hex(parsed.secondary, fallback.secondary),
      background: hex(parsed.background, fallback.background),
      text: hex(parsed.text, fallback.text),
      font: FONT_IDS.includes(parsed.font) ? parsed.font : fallback.font,
      bgStyle: (BG_STYLES as readonly string[]).includes(parsed.bgStyle) ? parsed.bgStyle : fallback.bgStyle,
      headline: (parsed.headline || fallback.headline).slice(0, 140),
      subheadline: (parsed.subheadline || fallback.subheadline).slice(0, 260),
      ctaText: (parsed.ctaText || fallback.ctaText).slice(0, 40),
      hashtag: (parsed.hashtag || fallback.hashtag).slice(0, 80),
      caption: (parsed.caption || fallback.caption).slice(0, 280),
      summary: (parsed.summary || fallback.summary).slice(0, 220),
    };
    return ok({ result, source: "ai" });
  } catch (e) {
    console.error("ai/campaign error", e);
    return ok({ result: fallback, source: "smart-engine" });
  }
});
