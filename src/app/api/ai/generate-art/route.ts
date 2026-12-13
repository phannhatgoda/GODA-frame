import { z } from "zod";
import { apiUser, handle, ok } from "@/lib/api";
import { rateLimit } from "@/lib/ratelimit";
import { aiJson, generateAiArtwork } from "@/lib/ai";

const schema = z.object({
  prompt: z.string().trim().min(3, "Nhập mô tả hình ảnh ít nhất 3 ký tự").max(600),
  type: z.enum(["avatar", "invitation"]).default("avatar"),
  slotShape: z.enum(["circle", "rounded", "rect"]).default("circle"),
});

interface ArtPlan {
  englishVisualPrompt: string;
  badge: string;
  title: string;
  subtitle: string;
  primary: string;
  textColor: string;
}

export const POST = handle(async (req: Request) => {
  const user = await apiUser();
  rateLimit(req, `ai-art:${user.id}`, 6, 60_000);
  const b = schema.parse(await req.json());

  const shapeDesc =
    b.slotShape === "circle"
      ? "a clean centered solid pure white circular blank placeholder area in the middle for a portrait photo"
      : b.slotShape === "rounded"
        ? "a clean centered solid pure white rounded-square blank placeholder area in the middle for a portrait photo"
        : "a clean centered solid pure white rectangular blank placeholder area in the middle for a portrait photo";

  // Ask LLM (Gemini / Groq / Claude) to craft a vivid studio art prompt + crisp Vietnamese text layers
  const planRes = await aiJson<ArtPlan>({
    system: [
      "Bạn là Giám đốc nghệ thuật cho nền tảng thiết kế khung avatar và thiệp mời doanh nghiệp GODA.Frame.",
      "Nhiệm vụ: Từ mô tả tiếng Việt của người dùng, trả về JSON gồm:",
      "1. englishVisualPrompt: câu prompt tiếng Anh chi tiết để mô hình tạo ảnh AI (FLUX/Gemini Image) vẽ NỀN KHUNG NGHỆ THUẬT thật đẹp (hoa vàng, ánh kim, ruy-băng, khung viền sang trọng, ánh sáng studio...) theo đúng ý người dùng. BẮT BUỘC phải giữ khoảng giữa trống trơn màu trắng để đục lỗ đặt ảnh chân dung, và TUYỆT ĐỐI KHÔNG vẽ chữ/text trong ảnh (vì chữ tiếng Việt sẽ đặt bằng layer riêng sắc nét ở trên).",
      "2. badge: dòng nhãn ngắn trên cùng (tiếng Việt, <= 30 ký tự).",
      "3. title: tiêu đề sự kiện chính (tiếng Việt, <= 40 ký tự).",
      "4. subtitle: dòng phụ bên dưới (tiếng Việt, <= 52 ký tự).",
      "5. primary: mã màu HEX chủ đạo (#RRGGBB).",
      "6. textColor: mã màu HEX cho chữ nổi bật trên nền đó (#RRGGBB).",
    ].join(" "),
    user: `Loại: ${b.type === "invitation" ? "Thiệp mời dọc 4:5" : "Khung avatar vuông 1:1"}. Vùng ảnh: ${shapeDesc}.\nYêu cầu người dùng: ${b.prompt}`,
  });

  const fallbackPrompt =
    `Luxury professional graphic design ${b.type === "invitation" ? "vertical event invitation border" : "square social media avatar frame border"}, ` +
    `inspired by: "${b.prompt}". Ornate decorative elements, golden floral ornaments and refined celebratory lighting framing the outer edges, ` +
    `with ${shapeDesc}, clean space at top for company logo and clean banner space at bottom for typography, ultra-crisp vector illustration quality, NO text, NO letters, NO watermark.`;

  const visualPrompt = planRes.data?.englishVisualPrompt
    ? `${planRes.data.englishVisualPrompt}, ${shapeDesc}, NO text, NO letters, NO words, NO watermark, high-end graphic design`
    : fallbackPrompt;

  const width = 1080;
  const height = b.type === "invitation" ? 1350 : 1080;
  const art = await generateAiArtwork({ visualPrompt, width, height });

  return ok({
    dataUrl: art.dataUrl,
    imageProvider: art.provider,
    textProvider: planRes.provider,
    badge: planRes.data?.badge || (b.type === "invitation" ? "TRÂN TRỌNG KÍNH MỜI" : "KỶ NIỆM ĐẶC BIỆT"),
    title: planRes.data?.title || b.prompt.slice(0, 38).toUpperCase(),
    subtitle: planRes.data?.subtitle || "Cùng lan toả khoảnh khắc đáng nhớ",
    primary: planRes.data?.primary && /^#[0-9a-fA-F]{6}$/.test(planRes.data.primary) ? planRes.data.primary : "#D97706",
    textColor: planRes.data?.textColor && /^#[0-9a-fA-F]{6}$/.test(planRes.data.textColor) ? planRes.data.textColor : "#FFFFFF",
  });
});
