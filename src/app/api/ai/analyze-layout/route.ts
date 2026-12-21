import { z } from "zod";
import { apiUser, handle, ok } from "@/lib/api";
import { rateLimit } from "@/lib/ratelimit";
import { aiJson } from "@/lib/ai";
import type { FontId } from "@/lib/types";

const localHintSchema = z
  .object({
    photo: z
      .object({
        enabled: z.boolean(),
        x: z.number(),
        y: z.number(),
        w: z.number(),
        h: z.number(),
        shape: z.enum(["circle", "rounded", "rect"]),
        needsCutout: z.boolean(),
      })
      .nullable(),
    texts: z.array(
      z.object({
        label: z.string(),
        placeholder: z.string(),
        x: z.number(),
        y: z.number(),
        maxWidth: z.number(),
        fontSize: z.number(),
        align: z.enum(["left", "center", "right"]),
        color: z.string(),
        weight: z.number(),
        font: z.enum(["be-vietnam", "inter", "montserrat", "playfair", "lora", "dancing"]),
      }),
    ),
    summary: z.string(),
  })
  .optional();

const schema = z.object({
  /** Base64 data URL (data:image/jpeg;base64,... or png) resized <= 900px on client */
  imageDataUrl: z.string().min(40).max(2_500_000),
  width: z.number().int().min(100).max(6000),
  height: z.number().int().min(100).max(6000),
  type: z.enum(["avatar", "invitation"]).default("avatar"),
  localHint: localHintSchema,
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
  const fb = b.localHint && (b.localHint.photo || b.localHint.texts.length > 0)
    ? b.localHint
    : heuristicFallback(b.width, b.height, b.type);

  const match = b.imageDataUrl.match(/^data:(image\/(?:png|jpeg|webp));base64,(.+)$/);
  if (!match) return ok({ result: fb, source: b.localHint?.photo ? "pixel-cv" : "heuristic" });
  const mediaType = match[1] as "image/png" | "image/jpeg" | "image/webp";
  const base64Data = match[2];

  const hintSummary =
    b.localHint && (b.localHint.photo || b.localHint.texts.length > 0)
      ? ` Gợi ý đo pixel sơ bộ (thang 0..1000): photo=${
          b.localHint.photo
            ? `(enabled:${b.localHint.photo.enabled}, x:${Math.round((b.localHint.photo.x / b.width) * 1000)}, y:${Math.round((b.localHint.photo.y / b.height) * 1000)}, w:${Math.round((b.localHint.photo.w / b.width) * 1000)}, h:${Math.round((b.localHint.photo.h / b.height) * 1000)}, shape:${b.localHint.photo.shape})`
            : "none"
        }, texts=${JSON.stringify(
          b.localHint.texts.map((t) => ({
            label: t.label,
            x: Math.round((t.x / b.width) * 1000),
            y: Math.round((t.y / b.height) * 1000),
            maxWidth: Math.round((t.maxWidth / b.width) * 1000),
          })),
        )}. Hãy kiểm chứng lại bằng mắt nhìn ảnh thật và trả về toạ độ chính xác nhất.`
      : "";

  const aiRes = await aiJson<{
    photo: DetectedPhotoSlot;
    texts: Omit<DetectedTextField, "font">[];
    summary: string;
  }>({
    system: [
      "Bạn là chuyên gia thị giác máy tính cho hệ thống GODA.Frame.",
      "Hãy quan sát kỹ ảnh thiết kế khung avatar hoặc thiệp mời và xác định chính xác toạ độ theo thang chuẩn hoá 0..1000 (trục X từ trái 0 đến phải 1000, trục Y từ trên 0 đến dưới 1000).",
      "Trả về đúng cấu trúc JSON: { \"photo\": { \"enabled\": boolean, \"x\": number, \"y\": number, \"w\": number, \"h\": number, \"shape\": \"circle\"|\"rounded\"|\"rect\", \"needsCutout\": boolean }, \"texts\": [ { \"label\": string, \"placeholder\": string, \"x\": number, \"y\": number, \"maxWidth\": number, \"fontSize\": number, \"align\": \"left\"|\"center\"|\"right\", \"color\": \"#RRGGBB\", \"weight\": 700 } ], \"summary\": string }.",
      "1. Vùng đặt ảnh chân dung (photo): CHỈ đặt enabled=true nếu trên ảnh thực sự có ô tròn/bo góc/vuông để dán ảnh chân dung. Nếu là thiệp mời chỉ có chữ và KHÔNG có ô dán ảnh, BẮT BUỘC đặt photo.enabled=false!",
      "2. Các vùng để trống dành cho khách điền thông tin (texts): tìm chính xác khoảng trống hoặc ô trống dành cho tên khách, chức danh, đơn vị. TUYỆT ĐỐI KHÔNG đặt chữ đè lên chữ đã in sẵn trên thiệp (như 'THƯ MỜI', tiêu đề sự kiện, ngày giờ, địa điểm). Với texts, x và y là tâm dòng chữ theo thang 0..1000, fontSize là tỉ lệ chiều rộng (ví dụ 48 = 4.8%). Chọn color tương phản tốt với nền (#FFFFFF trên nền tối, #17120E trên nền sáng). Nếu là khung avatar không có chỗ nhập chữ thì texts = [].",
    ].join(" "),
    user: `Loại chiến dịch: ${b.type === "invitation" ? "Thiệp mời" : "Frame avatar"}. Kích thước gốc: ${b.width}×${b.height}px. Hãy nhận diện chính xác vùng ảnh và các vùng chữ trống cần đặt trường nhập liệu.${hintSummary}`,
    image: { mediaType, base64: base64Data },
    userId: user.id,
  });

  if (!aiRes.data) {
    if (b.localHint && (b.localHint.photo || b.localHint.texts.length > 0)) {
      return ok({ result: b.localHint, source: "pixel-cv" });
    }
    return ok({
      result: {
        ...fb,
        summary: "Đã tự động căn bố cục gợi ý — bạn có thể kéo nhẹ khung ảnh hoặc ô chữ để tinh chỉnh theo ý muốn.",
      },
      source: "heuristic",
    });
  }

  const parsed = aiRes.data;
  const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));
  const scaleX = (v: number) => Math.round((clamp(Number(v) || 0, 0, 1000) / 1000) * b.width);
  const scaleY = (v: number) => Math.round((clamp(Number(v) || 0, 0, 1000) / 1000) * b.height);
  const hex = (v: string, d: string) => (/^#[0-9a-fA-F]{6}$/.test(v || "") ? v : d);

  const photo: DetectedPhotoSlot = parsed.photo
    ? {
        enabled: Boolean(parsed.photo.enabled),
        x: scaleX(parsed.photo.x),
        y: scaleY(parsed.photo.y),
        w: Math.max(40, scaleX(parsed.photo.w)),
        h: Math.max(40, scaleY(parsed.photo.h)),
        shape: ["circle", "rounded", "rect"].includes(parsed.photo.shape) ? parsed.photo.shape : "circle",
        needsCutout: Boolean(parsed.photo.needsCutout),
      }
    : fb.photo!;

  const texts: DetectedTextField[] = (parsed.texts || []).slice(0, 5).map((t) => ({
    label: (t.label || "Thông tin").slice(0, 40),
    placeholder: (t.placeholder || t.label || "Nhập nội dung").slice(0, 60),
    x: scaleX(t.x),
    y: scaleY(t.y),
    maxWidth: Math.max(120, scaleX(t.maxWidth || 700)),
    fontSize: Math.max(18, Math.round((clamp(Number(t.fontSize) || 48, 16, 120) / 1000) * b.width)),
    align: ["left", "center", "right"].includes(t.align) ? t.align : "center",
    color: hex(t.color, "#17120E"),
    weight: [400, 500, 600, 700, 800].includes(Number(t.weight)) ? Number(t.weight) : 700,
    font: "be-vietnam",
  }));

  return ok({
    result: { photo, texts, summary: parsed.summary || `AI (${aiRes.provider}) đã tự động nhận diện vùng ảnh và trường chữ.` },
    source: aiRes.provider,
  });
});
