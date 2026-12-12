import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { apiUser, handle, ok } from "@/lib/api";
import { rateLimit } from "@/lib/ratelimit";

const AVATAR_STYLES = ["gala-ring", "tech-hud", "laurel-gold", "ribbon-bold", "minimal-arch", "neon-glow"] as const;
const INVITE_STYLES = ["invite-gala", "invite-modern", "invite-festive", "invite-paper"] as const;
const ALL_STYLES = [...AVATAR_STYLES, ...INVITE_STYLES] as const;

export type FrameDesignStyle = (typeof ALL_STYLES)[number];

export interface FrameDesignSpec {
  type: "avatar" | "invitation";
  style: FrameDesignStyle;
  badge: string;
  title: string;
  subtitle: string;
  primary: string;
  secondary: string;
  bgColor: string;
  textColor: string;
  slotShape: "circle" | "rounded" | "rect";
  includePhoto: boolean;
  summary: string;
}

const schema = z.object({
  prompt: z.string().trim().min(3, "Nhập mô tả khung/thiệp ít nhất 3 ký tự").max(500),
  type: z.enum(["avatar", "invitation"]).default("avatar"),
});

function fallbackDesign(prompt: string, type: "avatar" | "invitation"): FrameDesignSpec {
  const p = prompt.toLowerCase();
  const isInvite = type === "invitation" || /(thiệp|mời|invitation|gala vip|workshop)/.test(p) && type !== "avatar";
  const finalType: "avatar" | "invitation" = type;

  // Pick style & palette from Vietnamese keywords
  let style: FrameDesignStyle = finalType === "invitation" ? "invite-modern" : "gala-ring";
  let primary = "#FF5A1F";
  let secondary = "#FDE68A";
  let bgColor = "#141110";
  let textColor = "#FFFFFF";
  let slotShape: "circle" | "rounded" | "rect" = "circle";

  if (finalType === "invitation") {
    if (/(tết|xuân|đỏ|vàng|year end|tất niên|lễ hội)/.test(p)) {
      style = "invite-festive";
      primary = "#C8102E";
      secondary = "#F5C542";
      bgColor = "#6E0817";
      textColor = "#FFF6E0";
    } else if (/(gala|vip|sang trọng|tối|đen|tri ân|đêm tiệc)/.test(p)) {
      style = "invite-gala";
      primary = "#D99B26";
      secondary = "#FDE68A";
      bgColor = "#111110";
      textColor = "#FAFAF9";
    } else if (/(thanh lịch|cổ điển|giấy|kem|hội thảo|triển lãm|paper)/.test(p)) {
      style = "invite-paper";
      primary = "#A1522B";
      secondary = "#E5D3B3";
      bgColor = "#FAF5EC";
      textColor = "#2A1A10";
      slotShape = "rounded";
    } else {
      style = "invite-modern";
      primary = "#2346FF";
      secondary = "#93C5FD";
      bgColor = "#F4F7FF";
      textColor = "#0B1233";
      slotShape = "rounded";
    }
  } else {
    if (/(tết|xuân|đỏ|vàng|year end|yep|tất niên|gala)/.test(p)) {
      style = "gala-ring";
      primary = "#C8102E";
      secondary = "#F5C542";
      bgColor = "#7F0A1C";
      textColor = "#FFF7E0";
    } else if (/(công nghệ|tech|kick-?off|xanh dương|ai|chuyển đổi số)/.test(p)) {
      style = "tech-hud";
      primary = "#2346FF";
      secondary = "#38BDF8";
      bgColor = "#0B1233";
      textColor = "#FFFFFF";
      slotShape = "rounded";
    } else if (/(kỷ niệm|tri ân|vinh danh|thành lập|nguyệt quế|vàng)/.test(p)) {
      style = "laurel-gold";
      primary = "#B47B2B";
      secondary = "#F5D07A";
      bgColor = "#171412";
      textColor = "#FFF8EB";
    } else if (/(tuyển dụng|hiring|xanh lá|môi trường|bền vững|văn hoá)/.test(p)) {
      style = "ribbon-bold";
      primary = "#0F9D74";
      secondary = "#A7F3D0";
      bgColor = "#064E3B";
      textColor = "#FFFFFF";
    } else if (/(neon|đêm nhạc|party|concert|sôi động|tím)/.test(p)) {
      style = "neon-glow";
      primary = "#22D3EE";
      secondary = "#E879F9";
      bgColor = "#070312";
      textColor = "#F5F3FF";
    } else if (/(tối giản|minimal|trắng đen|kiến trúc|hiện đại)/.test(p)) {
      style = "minimal-arch";
      primary = "#111110";
      secondary = "#FF5A1F";
      bgColor = "#FFFFFF";
      textColor = "#111110";
      slotShape = "rounded";
    }
  }

  if (/(ô vuông|khung vuông|bo góc)/.test(p)) slotShape = "rounded";
  if (/(hình tròn|ô tròn|vòng tròn)/.test(p)) slotShape = "circle";

  // Extract clean concise title from prompt
  const cleaned = prompt
    .replace(/^(thiết kế|tạo|làm|vẽ|khung|frame|avatar|thiệp mời|thiệp|cho sự kiện|cho chiến dịch)\s+/gi, "")
    .split(/[.,;\n]/)[0]
    .trim();
  const title = (cleaned.slice(0, 38) || (isInvite ? "GALA TRI ÂN 2026" : "YEAR END PARTY 2026")).toUpperCase();
  const badge = finalType === "invitation" ? "TRÂN TRỌNG KÍNH MỜI" : "SỰ KIỆN DOANH NGHIỆP 2026";
  const subtitle =
    finalType === "invitation"
      ? "Hân hạnh đón tiếp quý khách tham dự"
      : "Cùng lan toả tinh thần sự kiện";

  return {
    type: finalType,
    style,
    badge,
    title,
    subtitle,
    primary,
    secondary,
    bgColor,
    textColor,
    slotShape,
    includePhoto: true,
    summary: `AI đã thiết kế mẫu ${finalType === "invitation" ? "thiệp mời" : "frame avatar"} kèm ô ảnh trong suốt sẵn sàng sử dụng.`,
  };
}

export const POST = handle(async (req: Request) => {
  const user = await apiUser();
  rateLimit(req, `ai-design-frame:${user.id}`, 12, 60_000);
  const b = schema.parse(await req.json());
  const fb = fallbackDesign(b.prompt, b.type);

  if (!process.env.ANTHROPIC_API_KEY) {
    return ok({ spec: fb, source: "smart-engine" });
  }

  const allowedStyles = b.type === "invitation" ? [...INVITE_STYLES] : [...AVATAR_STYLES];
  const client = new Anthropic();
  try {
    const res = await client.beta.messages.create({
      model: "claude-opus-5-5",
      max_tokens: 1200,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: {
        effort: "low",
        format: {
          type: "json_schema",
          schema: {
            type: "object",
            properties: {
              style: { type: "string", enum: allowedStyles },
              badge: { type: "string" },
              title: { type: "string" },
              subtitle: { type: "string" },
              primary: { type: "string" },
              secondary: { type: "string" },
              bgColor: { type: "string" },
              textColor: { type: "string" },
              slotShape: { type: "string", enum: ["circle", "rounded", "rect"] },
              includePhoto: { type: "boolean" },
              summary: { type: "string" },
            },
            required: ["style", "badge", "title", "subtitle", "primary", "secondary", "bgColor", "textColor", "slotShape", "includePhoto", "summary"],
            additionalProperties: false,
          },
        },
      },
      system:
        "Bạn là chuyên gia thiết kế đồ hoạ sự kiện Việt Nam cho GODA.Frame. Từ yêu cầu của người dùng, hãy trả về thông số thiết kế khung avatar hoặc thiệp mời hài hoà, sang trọng. Tiêu đề (title) ngắn gọn dưới 34 ký tự để in rõ trên khung; badge dưới 28 ký tự; subtitle dưới 46 ký tự. Mọi màu là HEX #RRGGBB có độ tương phản tốt giữa bgColor và textColor.",
      messages: [
        {
          role: "user",
          content: `Loại thiết kế: ${b.type === "invitation" ? "Thiệp mời (1080×1350)" : "Frame avatar (1080×1080)"}\nYêu cầu: ${b.prompt}`,
        },
      ],
    });

    if (res.stop_reason === "refusal") return ok({ spec: fb, source: "smart-engine" });
    const textBlock = res.content.find((x) => x.type === "text");
    if (!textBlock || textBlock.type !== "text") return ok({ spec: fb, source: "smart-engine" });
    const parsed = JSON.parse(textBlock.text) as Omit<FrameDesignSpec, "type">;
    const hex = (v: string, d: string) => (/^#[0-9a-fA-F]{6}$/.test(v) ? v : d);

    const spec: FrameDesignSpec = {
      type: b.type,
      style: (allowedStyles as string[]).includes(parsed.style) ? parsed.style : fb.style,
      badge: (parsed.badge || fb.badge).slice(0, 36),
      title: (parsed.title || fb.title).slice(0, 44),
      subtitle: (parsed.subtitle || fb.subtitle).slice(0, 56),
      primary: hex(parsed.primary, fb.primary),
      secondary: hex(parsed.secondary, fb.secondary),
      bgColor: hex(parsed.bgColor, fb.bgColor),
      textColor: hex(parsed.textColor, fb.textColor),
      slotShape: ["circle", "rounded", "rect"].includes(parsed.slotShape) ? parsed.slotShape : fb.slotShape,
      includePhoto: typeof parsed.includePhoto === "boolean" ? parsed.includePhoto : true,
      summary: (parsed.summary || fb.summary).slice(0, 180),
    };
    return ok({ spec, source: "ai" });
  } catch (e) {
    console.error("ai/design-frame error", e);
    return ok({ spec: fb, source: "smart-engine" });
  }
});
