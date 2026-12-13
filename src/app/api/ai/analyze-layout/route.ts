import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { apiUser, handle, ok } from "@/lib/api";
import { rateLimit } from "@/lib/ratelimit";
import type { FontId } from "@/lib/types";

const schema = z.object({
  /** Base64 data URL (data:image/jpeg;base64,... or png) resized <= 900px on client */
  imageDataUrl: z.string().min(40).max(2_500_000),
  width: z.number().int().min(100).max(6000),
  height: z.number().int().min(100).max(6000),
  type: z.enum(["avatar", "invitation"]).default("avatar"),
});

export interface DetectedPhotoSlot {
  enabled: boolean;
  x: number;
  y: number;
  w: number;
  h: number;
  shape: "circle" | "rounded" | "rect";
  needsCutout: boolean;
}

export interface DetectedTextField {
  label: string;
  placeholder: string;
  x: number;
  y: number;
  maxWidth: number;
  fontSize: number;
  align: "left" | "center" | "right";
  color: string;
  weight: number;
  font: FontId;
}

export interface LayoutAnalysisResult {
  photo: DetectedPhotoSlot | null;
  texts: DetectedTextField[];
  summary: string;
}

function heuristicFallback(W: number, H: number, type: "avatar" | "invitation"): LayoutAnalysisResult {
  const isPortrait = H > W * 1.1;
  if (type === "invitation" || isPortrait) {
    const slotSize = Math.round(W * 0.42);
    return {
      photo: {
        enabled: true,
        x: Math.round((W - slotSize) / 2),
        y: Math.round(H * 0.25),
        w: slotSize,
        h: slotSize,
        shape: "circle",
        needsCutout: false,
      },
      texts: [
        {
          label: "Họ và tên",
          placeholder: "Nguyễn Minh Anh",
          x: Math.round(W * 0.5),
          y: Math.round(H * 0.67),
          maxWidth: Math.round(W * 0.76),
          fontSize: Math.round(W * 0.056),
          align: "center",
          color: "#17120E",
          weight: 700,
          font: "be-vietnam",
        },
        {
          label: "Chức danh / Đơn vị",
          placeholder: "Trưởng phòng Truyền thông",
          x: Math.round(W * 0.5),
          y: Math.round(H * 0.73),
          maxWidth: Math.round(W * 0.7),
          fontSize: Math.round(W * 0.03),
          align: "center",
          color: "#4A4A46",
          weight: 500,
          font: "be-vietnam",
        },
      ],
      summary: "Đã đề xuất vùng ảnh tròn và 2 vùng nhập Họ tên & Chức danh theo bố cục thiệp.",
    };
  }
  const slotSize = Math.round(W * 0.72);
  return {
    photo: {
      enabled: true,
      x: Math.round((W - slotSize) / 2),
      y: Math.round((H - slotSize) / 2),
      w: slotSize,
      h: slotSize,
      shape: "circle",
      needsCutout: false,
    },
    texts: [],
    summary: "Đã căn sẵn vùng đặt ảnh tròn ở trung tâm khung avatar.",
  };
}

export const POST = handle(async (req: Request) => {
  const user = await apiUser();
  rateLimit(req, `ai-layout:${user.id}`, 10, 60_000);
  const b = schema.parse(await req.json());
  const fb = heuristicFallback(b.width, b.height, b.type);

  const match = b.imageDataUrl.match(/^data:(image\/(?:png|jpeg|webp));base64,(.+)$/);
  if (!match) return ok({ result: fb, source: "heuristic" });
  const mediaType = match[1] as "image/png" | "image/jpeg" | "image/webp";
  const base64Data = match[2];

  if (!process.env.ANTHROPIC_API_KEY) {
    return ok({ result: fb, source: "heuristic" });
  }

  const client = new Anthropic();
  try {
    const res = await client.beta.messages.create({
      model: "claude-opus-5-5",
      max_tokens: 1600,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: {
        effort: "low",
        format: {
          type: "json_schema",
          schema: {
            type: "object",
            properties: {
              photo: {
                type: "object",
                properties: {
                  enabled: { type: "boolean" },
                  x: { type: "number" },
                  y: { type: "number" },
                  w: { type: "number" },
                  h: { type: "number" },
                  shape: { type: "string", enum: ["circle", "rounded", "rect"] },
                  needsCutout: { type: "boolean" },
                },
                required: ["enabled", "x", "y", "w", "h", "shape", "needsCutout"],
                additionalProperties: false,
              },
              texts: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    label: { type: "string" },
                    placeholder: { type: "string" },
                    x: { type: "number" },
                    y: { type: "number" },
                    maxWidth: { type: "number" },
                    fontSize: { type: "number" },
                    align: { type: "string", enum: ["left", "center", "right"] },
                    color: { type: "string" },
                    weight: { type: "number" },
                  },
                  required: ["label", "placeholder", "x", "y", "maxWidth", "fontSize", "align", "color", "weight"],
                  additionalProperties: false,
                },
              },
              summary: { type: "string" },
            },
            required: ["photo", "texts", "summary"],
            additionalProperties: false,
          },
        },
      },
      system: [
        "Bạn là chuyên gia thị giác máy tính cho hệ thống GODA.Frame.",
        "Hãy quan sát ảnh thiết kế khung avatar hoặc thiệp mời và xác định chính xác toạ độ theo thang chuẩn hoá 0..1000 (trục X từ trái 0 đến phải 1000, trục Y từ trên 0 đến dưới 1000):",
        "1. Vùng đặt ảnh chân dung (photo): xác định hình tròn (circle), bo góc (rounded), hay vuông/chữ nhật (rect) — kể cả khi vùng đó đang là nền trắng/xám/ô trống chưa xoá nền (khi đó đặt needsCutout=true).",
        "2. Các vùng để trống dành cho khách điền thông tin (texts): ví dụ dòng 'Kính mời: ____', ô trống tên khách, chức danh, phòng ban, lời chúc. Nếu là khung avatar không có chỗ nhập chữ thì trả về texts = [].",
        "Lưu ý: Với texts, x và y là điểm tâm dòng chữ (center X, baseline-center Y theo thang 0..1000), maxWidth theo thang 0..1000, fontSize theo tỉ lệ chiều rộng (ví dụ 45 = 4.5% chiều rộng). Chọn color tương phản tốt với nền tại vị trí đó (#RRGGBB).",
      ].join(" "),
      messages: [
        {
          role: "user",
          content: [
            {
              type: "image",
              source: { type: "base64", media_type: mediaType, data: base64Data },
            },
            {
              type: "text",
              text: `Loại chiến dịch: ${b.type === "invitation" ? "Thiệp mời" : "Frame avatar"}. Kích thước gốc: ${b.width}×${b.height}px. Hãy nhận diện chính xác vùng ảnh và các vùng chữ trống cần đặt trường nhập liệu.`,
            },
          ],
        },
      ],
    });

    if (res.stop_reason === "refusal") return ok({ result: fb, source: "heuristic" });
    const textBlock = res.content.find((x) => x.type === "text");
    if (!textBlock || textBlock.type !== "text") return ok({ result: fb, source: "heuristic" });

    const parsed = JSON.parse(textBlock.text) as {
      photo: DetectedPhotoSlot;
      texts: Omit<DetectedTextField, "font">[];
      summary: string;
    };

    const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));
    const scaleX = (v: number) => Math.round((clamp(v, 0, 1000) / 1000) * b.width);
    const scaleY = (v: number) => Math.round((clamp(v, 0, 1000) / 1000) * b.height);
    const hex = (v: string, d: string) => (/^#[0-9a-fA-F]{6}$/.test(v) ? v : d);

    const photo: DetectedPhotoSlot = {
      enabled: parsed.photo.enabled,
      x: scaleX(parsed.photo.x),
      y: scaleY(parsed.photo.y),
      w: Math.max(40, scaleX(parsed.photo.w)),
      h: Math.max(40, scaleY(parsed.photo.h)),
      shape: parsed.photo.shape,
      needsCutout: parsed.photo.needsCutout,
    };

    const texts: DetectedTextField[] = (parsed.texts || []).slice(0, 5).map((t) => ({
      label: (t.label || "Thông tin").slice(0, 40),
      placeholder: (t.placeholder || t.label || "Nhập nội dung").slice(0, 60),
      x: scaleX(t.x),
      y: scaleY(t.y),
      maxWidth: Math.max(120, scaleX(t.maxWidth || 700)),
      fontSize: Math.max(18, Math.round((clamp(t.fontSize || 48, 16, 120) / 1000) * b.width)),
      align: t.align || "center",
      color: hex(t.color, "#17120E"),
      weight: [400, 500, 600, 700, 800].includes(t.weight) ? t.weight : 700,
      font: "be-vietnam",
    }));

    return ok({
      result: { photo, texts, summary: parsed.summary || "AI đã tự động nhận diện vùng ảnh và trường chữ." },
      source: "ai-vision",
    });
  } catch (e) {
    console.error("ai/analyze-layout error", e);
    return ok({ result: fb, source: "heuristic" });
  }
});
