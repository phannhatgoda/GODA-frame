import { z } from "zod";
import { apiUser, handle, ok } from "@/lib/api";
import { rateLimit } from "@/lib/ratelimit";
import { aiJson, generateAiArtwork } from "@/lib/ai";
import { listActiveAiKeys } from "@/lib/aiKeys";
import { buildStudioVectorArt, type ArtMotif, type ArtVariant } from "@/lib/artTemplates";

const schema = z.object({
  prompt: z.string().trim().min(3, "Nhập mô tả hình ảnh ít nhất 3 ký tự").max(600),
  type: z.enum(["avatar", "invitation"]).default("avatar"),
  slotShape: z.enum(["circle", "rounded", "rect"]).default("circle"),
});

export interface GeneratedArtOption {
  id: string;
  styleName: string;
  dataUrl: string;
  badge: string;
  title: string;
  subtitle: string;
  primary: string;
  secondary: string;
  textColor: string;
  provider: string;
}

interface AiCreativeBrief {
  badge: string;
  title: string;
  subtitle: string;
  motif: ArtMotif;
  englishVisualPrompt: string;
  palettes: Array<{
    styleName: string;
    bg1: string;
    bg2: string;
    primary: string;
    accent: string;
    textColor: string;
  }>;
}

function inferMotif(prompt: string): ArtMotif {
  const p = prompt.toLowerCase();
  if (/(cúp|vinh danh|giải thưởng|trophy|award|top)/.test(p)) return "trophy";
  if (/(hoa|mai|đào|cúc|floral|flower|lá)/.test(p)) return "floral";
  if (/(công nghệ|tech|ai|kick-?off|digital|số)/.test(p)) return "tech";
  if (/(kỷ niệm|thành lập|năm|anniversary|nguyệt quế|tri ân)/.test(p)) return "laurel";
  if (/(pháo hoa|tết|year end|yep|tất niên|lễ hội|bứt phá)/.test(p)) return "fireworks";
  return "ribbon";
}

function defaultBrief(prompt: string, type: "avatar" | "invitation"): AiCreativeBrief {
  const p = prompt.toLowerCase();
  const motif = inferMotif(prompt);
  const isRedGold = /(đỏ|vàng|tết|year end|yep|lễ hội|bứt phá|gala)/.test(p);
  const isBlue = /(xanh dương|công nghệ|tech|kick-?off|fpt|blue)/.test(p);

  const cleanedTitle = prompt
    .replace(/^(thiết kế|tạo|vẽ|khung|frame|avatar|thiệp mời|thiệp)\s+/gi, "")
    .split(/[.,;\n]/)[0]
    .trim()
    .slice(0, 36)
    .toUpperCase();

  return {
    badge: type === "invitation" ? "TRÂN TRỌNG KÍNH MỜI" : "SỰ KIỆN ĐẶC BIỆT · 2026",
    title: cleanedTitle || (type === "invitation" ? "GALA TRI ÂN 2026" : "YEAR END PARTY 2026"),
    subtitle: "Cùng lan toả tinh thần sự kiện",
    motif,
    englishVisualPrompt: `Modern sleek luxury corporate event graphic design background, celebratory lighting, ${motif === "trophy" ? "sleek metallic golden trophies symmetrically placed on left and right sides" : motif === "floral" ? "elegant golden botanical flowers framing left and right sides" : "refined golden celebratory geometric accents and sparkles"}, clean corporate aesthetics, NO antique wooden frame, NO text, NO watermark`,
    palettes: isRedGold
      ? [
          { styleName: "Đỏ Son · Ánh Kim", bg1: "#9B0D22", bg2: "#4A0710", primary: "#C8102E", accent: "#F5C542", textColor: "#FFF8E1" },
          { styleName: "Hoàng Gia Nền Tối", bg1: "#2B1810", bg2: "#0E0907", primary: "#D99B26", accent: "#FDE68A", textColor: "#FFF6DB" },
          { styleName: "Lễ Hội Rực Rỡ", bg1: "#B45309", bg2: "#5C1111", primary: "#F59E0B", accent: "#FEF08A", textColor: "#FFFFFF" },
        ]
      : isBlue
        ? [
            { styleName: "Công Nghệ Xanh Dương", bg1: "#1D4ED8", bg2: "#060B21", primary: "#2346FF", accent: "#38BDF8", textColor: "#FFFFFF" },
            { styleName: "Ánh Kim Sang Trọng", bg1: "#1E1B18", bg2: "#0B0A09", primary: "#D99B26", accent: "#FDE68A", textColor: "#FFF8E1" },
            { styleName: "Hiện Đại Năng Động", bg1: "#0F766E", bg2: "#042F2E", primary: "#14B8A6", accent: "#99F6E4", textColor: "#FFFFFF" },
          ]
        : [
            { styleName: "Sang Trọng Ánh Kim", bg1: "#2A1B12", bg2: "#0D0907", primary: "#D99B26", accent: "#FDE68A", textColor: "#FFF8E1" },
            { styleName: "Đỏ Vàng Lễ Hội", bg1: "#9B0D22", bg2: "#4A0710", primary: "#C8102E", accent: "#F5C542", textColor: "#FFF8E1" },
            { styleName: "Hiện Đại Tinh Gọn", bg1: "#1E3A8A", bg2: "#090F26", primary: "#3B82F6", accent: "#93C5FD", textColor: "#FFFFFF" },
          ],
  };
}

export const POST = handle(async (req: Request) => {
  const user = await apiUser();
  rateLimit(req, `ai-art:${user.id}`, 20, 60_000);
  const b = schema.parse(await req.json());
  const width = 1080;
  const height = b.type === "invitation" ? 1350 : 1080;
  const fb = defaultBrief(b.prompt, b.type);

  // 1. Ask connected LLM (Groq / Gemini / Claude) to extract crisp Vietnamese copy, motif & 3 distinct color palettes
  const aiRes = await aiJson<AiCreativeBrief>({
    system: [
      "Bạn là Giám đốc nghệ thuật đồ hoạ sự kiện chuyên nghiệp cho GODA.Frame.",
      "Từ mô tả tiếng Việt của người dùng, hãy trả về JSON đúng cấu trúc:",
      '{ "badge": "nhãn ngắn trên cùng <= 28 ký tự (VD: FPT TELECOM · 30 NĂM)", "title": "tiêu đề chính <= 34 ký tự (VD: TIỆC CUỐI NĂM · BỨT PHÁ)", "subtitle": "dòng phụ <= 48 ký tự", "motif": "trophy|floral|fireworks|tech|laurel|ribbon", "englishVisualPrompt": "prompt tiếng Anh thiết kế đồ hoạ sự kiện hiện đại, sang trọng, KHÔNG khung gỗ cổ điển, KHÔNG chữ, KHÔNG watermark", "palettes": [ { "styleName": "tên phong cách 1", "bg1": "#RRGGBB", "bg2": "#RRGGBB", "primary": "#RRGGBB", "accent": "#RRGGBB", "textColor": "#RRGGBB" }, { ...phong cách 2... }, { ...phong cách 3... } ] }',
      "Chọn motif sát nhất với mô tả (nếu nhắc cúp -> trophy, hoa -> floral, pháo hoa/YEP -> fireworks, công nghệ -> tech, kỷ niệm/nguyệt quế -> laurel). Luôn trả về đúng 3 palettes khác nhau rõ rệt.",
    ].join(" "),
    user: `Loại: ${b.type === "invitation" ? "Thiệp mời 4:5" : "Khung avatar 1:1"}. Yêu cầu: ${b.prompt}`,
    userId: user.id,
  });

  const brief: AiCreativeBrief = {
    badge: (aiRes.data?.badge || fb.badge).slice(0, 34),
    title: (aiRes.data?.title || fb.title).slice(0, 40),
    subtitle: (aiRes.data?.subtitle || fb.subtitle).slice(0, 56),
    motif: (["trophy", "floral", "fireworks", "tech", "laurel", "ribbon"] as const).includes(aiRes.data?.motif as ArtMotif)
      ? (aiRes.data!.motif as ArtMotif)
      : fb.motif,
    englishVisualPrompt: aiRes.data?.englishVisualPrompt || fb.englishVisualPrompt,
    palettes:
      Array.isArray(aiRes.data?.palettes) && aiRes.data!.palettes.length >= 3
        ? aiRes.data!.palettes.slice(0, 3)
        : fb.palettes,
  };

  const hex = (v: string, d: string) => (/^#[0-9a-fA-F]{6}$/.test(v || "") ? v : d);
  const variants: ArtVariant[] = ["luxury", "festive", "modern"];

  // Check if user actually has a dedicated or shared Image AI key (Gemini or Hugging Face) — NEVER use watermarked Pollinations!
  const dbKeys = await listActiveAiKeys();
  const userAccessibleKeys = dbKeys.filter((k) => !k.userIds || k.userIds.length === 0 || k.userIds.includes(user.id));
  const hasRealImageKey =
    Boolean(process.env.GEMINI_API_KEY || process.env.HF_TOKEN) ||
    userAccessibleKeys.some((k) => k.kind === "gemini" || k.kind === "huggingface");

  const options: GeneratedArtOption[] = await Promise.all(
    variants.map(async (variant, idx) => {
      const pal = brief.palettes[idx] || fb.palettes[idx];
      const bg1 = hex(pal.bg1, fb.palettes[idx].bg1);
      const bg2 = hex(pal.bg2, fb.palettes[idx].bg2);
      const primary = hex(pal.primary, fb.palettes[idx].primary);
      const accent = hex(pal.accent, fb.palettes[idx].accent);
      const textColor = hex(pal.textColor, fb.palettes[idx].textColor);
      const styleName = pal.styleName || fb.palettes[idx].styleName;

      // Always build a clean studio vector fallback first (0% error rate, 0% watermark)
      const vectorDataUrl = buildStudioVectorArt({
        width,
        height,
        slotShape: b.slotShape,
        motif: brief.motif,
        variant,
        bg1,
        bg2,
        primary,
        accent,
      });

      if (hasRealImageKey) {
        try {
          const styleHint =
            variant === "luxury"
              ? "ultra-clean luxury dark & metallic gold corporate event key visual"
              : variant === "festive"
                ? "vibrant celebratory red and gold gala key visual with glowing bokeh"
                : "sleek modern minimalist corporate graphic design border with clean geometric lines";
          const shapeHint =
            b.slotShape === "circle"
              ? "empty clean center circle for portrait photo"
              : "empty clean center rounded square for portrait photo";
          const art = await generateAiArtwork({
            visualPrompt: `${brief.englishVisualPrompt}, ${styleHint}, ${shapeHint}, flat 2D graphic design layout, NO wooden frame, NO antique painting frame, NO text, NO watermark`,
            width,
            height,
            userId: user.id,
          });
          if (art.provider !== "pollinations") {
            return {
              id: `opt_${idx + 1}`,
              styleName,
              dataUrl: art.dataUrl,
              badge: brief.badge,
              title: brief.title,
              subtitle: brief.subtitle,
              primary,
              secondary: accent,
              textColor,
              provider: art.provider,
            };
          }
        } catch (e) {
          console.warn(`Option ${idx + 1} raster AI failed, using crisp vector art:`, (e as Error).message);
        }
      }

      return {
        id: `opt_${idx + 1}`,
        styleName,
        dataUrl: vectorDataUrl,
        badge: brief.badge,
        title: brief.title,
        subtitle: brief.subtitle,
        primary,
        secondary: accent,
        textColor,
        provider: aiRes.provider !== "none" ? `${aiRes.provider} · Studio Vector` : "Studio Vector",
      };
    }),
  );

  return ok({
    options,
    // Keep top-level fields for backwards compatibility
    ...options[0],
  });
});
