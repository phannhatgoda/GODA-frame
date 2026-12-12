"use client";
import { TEXT_FX_DEFAULT, type PhotoSlot, type TextField } from "../types";
import type { FrameDesignSpec, FrameDesignStyle } from "@/app/api/ai/design-frame/route";

export interface FrameTemplatePreset {
  id: string;
  name: string;
  category: string;
  spec: FrameDesignSpec;
}

export const FRAME_TEMPLATES: FrameTemplatePreset[] = [
  {
    id: "tpl-yep",
    name: "Year End Party · Lễ hội",
    category: "Avatar",
    spec: {
      type: "avatar",
      style: "gala-ring",
      badge: "YEAR END PARTY · 2026",
      title: "BỨT PHÁ VƯƠN TẦM",
      subtitle: "Cùng lan toả tinh thần sự kiện",
      primary: "#C8102E",
      secondary: "#F5C542",
      bgColor: "#7A0A1B",
      textColor: "#FFF6E0",
      slotShape: "circle",
      includePhoto: true,
      summary: "Khung avatar lễ hội đỏ son – vàng kim nổi bật.",
    },
  },
  {
    id: "tpl-tech",
    name: "Kick-off Công nghệ",
    category: "Avatar",
    spec: {
      type: "avatar",
      style: "tech-hud",
      badge: "KICK-OFF Q1 · 2026",
      title: "GO FORWARD",
      subtitle: "Đổi mới sáng tạo · Tăng tốc dẫn đầu",
      primary: "#2346FF",
      secondary: "#38BDF8",
      bgColor: "#0B1233",
      textColor: "#FFFFFF",
      slotShape: "rounded",
      includePhoto: true,
      summary: "Khung góc ngắm công nghệ xanh dương hiện đại.",
    },
  },
  {
    id: "tpl-laurel",
    name: "Kỷ niệm & Vinh danh",
    category: "Avatar",
    spec: {
      type: "avatar",
      style: "laurel-gold",
      badge: "10 NĂM ĐỒNG HÀNH",
      title: "TỰ HÀO TIẾP BƯỚC",
      subtitle: "Gắn kết bền lâu · Kiến tạo tương lai",
      primary: "#C48A2C",
      secondary: "#F5D487",
      bgColor: "#141210",
      textColor: "#FFF8EB",
      slotShape: "circle",
      includePhoto: true,
      summary: "Khung vòng vàng đồng sang trọng cho lễ kỷ niệm.",
    },
  },
  {
    id: "tpl-hiring",
    name: "Tuyển dụng & Văn hoá",
    category: "Avatar",
    spec: {
      type: "avatar",
      style: "ribbon-bold",
      badge: "WE ARE HIRING · 2026",
      title: "PROUD TEAM MEMBER",
      subtitle: "Gia nhập đội ngũ kiến tạo tương lai",
      primary: "#0F9D74",
      secondary: "#A7F3D0",
      bgColor: "#064E3B",
      textColor: "#FFFFFF",
      slotShape: "circle",
      includePhoto: true,
      summary: "Khung dải ruy-băng xanh ngọc chuyên nghiệp.",
    },
  },
  {
    id: "tpl-minimal",
    name: "Tối giản Kiến trúc",
    category: "Avatar",
    spec: {
      type: "avatar",
      style: "minimal-arch",
      badge: "GODA STUDIO · 2026",
      title: "DESIGN & CULTURE",
      subtitle: "Tinh gọn · Hiện đại · Chuẩn thương hiệu",
      primary: "#111110",
      secondary: "#FF5A1F",
      bgColor: "#FFFFFF",
      textColor: "#111110",
      slotShape: "rounded",
      includePhoto: true,
      summary: "Khung viền mảnh tối giản phong cách gallery.",
    },
  },
  {
    id: "tpl-neon",
    name: "Đêm nhạc Neon Party",
    category: "Avatar",
    spec: {
      type: "avatar",
      style: "neon-glow",
      badge: "MUSIC NIGHT · LIVE",
      title: "LIGHT UP THE NIGHT",
      subtitle: "Sẵn sàng bùng nổ cùng đêm tiệc",
      primary: "#22D3EE",
      secondary: "#E879F9",
      bgColor: "#070312",
      textColor: "#F5F3FF",
      slotShape: "circle",
      includePhoto: true,
      summary: "Khung phát sáng neon rực rỡ cho đêm tiệc âm nhạc.",
    },
  },
  {
    id: "tpl-invite-gala",
    name: "Thiệp Gala VIP Nền tối",
    category: "Thiệp mời",
    spec: {
      type: "invitation",
      style: "invite-gala",
      badge: "TRÂN TRỌNG KÍNH MỜI",
      title: "GALA TRI ÂN 2026",
      subtitle: "18:00 · 25.12.2026 · Grand Ballroom",
      primary: "#D99B26",
      secondary: "#FDE68A",
      bgColor: "#111110",
      textColor: "#FAFAF9",
      slotShape: "circle",
      includePhoto: true,
      summary: "Thiệp mời Gala nền tối viền vàng đồng sang trọng.",
    },
  },
  {
    id: "tpl-invite-modern",
    name: "Thiệp Hội nghị / Workshop",
    category: "Thiệp mời",
    spec: {
      type: "invitation",
      style: "invite-modern",
      badge: "HỘI THẢO CHUYÊN ĐỀ",
      title: "AI THỰC CHIẾN 2026",
      subtitle: "08:30 · Thứ Bảy · Trung tâm Hội nghị",
      primary: "#2346FF",
      secondary: "#93C5FD",
      bgColor: "#F4F7FF",
      textColor: "#0B1233",
      slotShape: "rounded",
      includePhoto: true,
      summary: "Thiệp hội thảo hiện đại có ô ảnh diễn giả/khách mời.",
    },
  },
  {
    id: "tpl-invite-festive",
    name: "Thiệp Tất Niên / Lễ hội",
    category: "Thiệp mời",
    spec: {
      type: "invitation",
      style: "invite-festive",
      badge: "THƯ MỜI THAM DỰ",
      title: "YEAR END PARTY 2026",
      subtitle: "Cùng nâng ly khép lại một năm rực rỡ",
      primary: "#C8102E",
      secondary: "#F5C542",
      bgColor: "#6E0817",
      textColor: "#FFF6E0",
      slotShape: "circle",
      includePhoto: true,
      summary: "Thiệp tất niên đỏ vàng ấm cúng, trang trọng.",
    },
  },
  {
    id: "tpl-invite-paper",
    name: "Thiệp Cổ điển Thanh lịch",
    category: "Thiệp mời",
    spec: {
      type: "invitation",
      style: "invite-paper",
      badge: "TRÂN TRỌNG KÍNH MỜI",
      title: "LỄ KỶ NIỆM THÀNH LẬP",
      subtitle: "Sự hiện diện của quý khách là niềm vinh hạnh",
      primary: "#A1522B",
      secondary: "#E5D3B3",
      bgColor: "#FAF5EC",
      textColor: "#2A1A10",
      slotShape: "rounded",
      includePhoto: false,
      summary: "Thiệp nền giấy kem thanh lịch, tôn vinh tên khách mời.",
    },
  },
];

export function computeLayoutForSpec(spec: FrameDesignSpec): {
  width: number;
  height: number;
  photo: PhotoSlot;
  texts: TextField[];
} {
  const isInvite = spec.type === "invitation";
  const width = 1080;
  const height = isInvite ? 1350 : 1080;

  if (!isInvite) {
    const pad = spec.style === "minimal-arch" ? 130 : 118;
    const slotW = width - pad * 2;
    const slotH = slotW;
    const photo: PhotoSlot = {
      enabled: spec.includePhoto,
      x: pad,
      y: Math.round((height - slotH) / 2) - 42,
      w: slotW,
      h: slotH,
      shape: spec.slotShape,
      layer: "below",
    };
    return { width, height, photo, texts: [] };
  }

  const slotSize = 420;
  const photo: PhotoSlot = {
    enabled: spec.includePhoto,
    x: Math.round((width - slotSize) / 2),
    y: 350,
    w: slotSize,
    h: slotSize,
    shape: spec.slotShape,
    layer: "below",
  };

  const nameY = spec.includePhoto ? 890 : 660;
  const roleY = spec.includePhoto ? 968 : 748;
  const texts: TextField[] = [
    {
      id: "guest_name",
      label: "Tên khách mời",
      placeholder: "Nguyễn Minh Anh",
      defaultValue: "",
      x: width / 2,
      y: nameY,
      maxWidth: 820,
      fontSize: 60,
      font: spec.style === "invite-paper" || spec.style === "invite-gala" ? "playfair" : "be-vietnam",
      color: spec.textColor,
      weight: 700,
      align: "center",
      uppercase: false,
      required: true,
      ...TEXT_FX_DEFAULT,
    },
    {
      id: "guest_role",
      label: "Chức danh / Đơn vị",
      placeholder: "Giám đốc Đối ngoại · Công ty ABC",
      defaultValue: "",
      x: width / 2,
      y: roleY,
      maxWidth: 760,
      fontSize: 32,
      font: "be-vietnam",
      color: spec.secondary,
      weight: 500,
      align: "center",
      uppercase: false,
      required: false,
      ...TEXT_FX_DEFAULT,
    },
  ];
  return { width, height, photo, texts };
}

function slotPath(ctx: CanvasRenderingContext2D, slot: PhotoSlot, expand = 0) {
  const x = slot.x - expand;
  const y = slot.y - expand;
  const w = slot.w + expand * 2;
  const h = slot.h + expand * 2;
  ctx.beginPath();
  if (slot.shape === "circle") {
    ctx.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
  } else if (slot.shape === "rounded") {
    ctx.roundRect(x, y, w, h, Math.min(w, h) * 0.08);
  } else {
    ctx.rect(x, y, w, h);
  }
}

function drawViewfinder(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, len: number, color: string, lw = 4) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = lw;
  ctx.lineCap = "square";
  // TL
  ctx.beginPath();
  ctx.moveTo(x, y + len); ctx.lineTo(x, y); ctx.lineTo(x + len, y);
  // TR
  ctx.moveTo(x + w - len, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w, y + len);
  // BL
  ctx.moveTo(x, y + h - len); ctx.lineTo(x, y + h); ctx.lineTo(x + len, y + h);
  // BR
  ctx.moveTo(x + w - len, y + h); ctx.lineTo(x + w, y + h); ctx.lineTo(x + w, y + h - len);
  ctx.stroke();
  ctx.restore();
}

function drawFitText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, maxW: number, startSize: number, weight: number, family: string, color: string) {
  let size = startSize;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  while (size > 18) {
    ctx.font = `${weight} ${size}px ${family}`;
    if (ctx.measureText(text).width <= maxW) break;
    size -= 2;
  }
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

/** Renders the frame/invitation artwork onto a canvas with a true transparent hole for the photo slot. */
export function drawDesignToCanvas(canvas: HTMLCanvasElement, spec: FrameDesignSpec, previewSamplePhoto = false) {
  const layout = computeLayoutForSpec(spec);
  const { width: W, height: H, photo } = layout;
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return layout;

  const SANS = "'Be Vietnam Pro', system-ui, sans-serif";
  const SERIF = "'Playfair Display', Georgia, serif";
  const style: FrameDesignStyle = spec.style;

  ctx.clearRect(0, 0, W, H);

  // 1. Base background fill
  const bgGrad = ctx.createLinearGradient(0, 0, W, H);
  if (style === "minimal-arch" || style === "invite-paper" || style === "invite-modern") {
    bgGrad.addColorStop(0, spec.bgColor);
    bgGrad.addColorStop(1, spec.bgColor);
  } else {
    bgGrad.addColorStop(0, spec.bgColor);
    bgGrad.addColorStop(0.55, spec.bgColor);
    bgGrad.addColorStop(1, spec.primary);
  }
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  // 2. Subtle architectural ornaments per style
  ctx.save();
  if (style === "gala-ring" || style === "invite-festive") {
    // Subtle festive dot pattern & radial glow
    const glow = ctx.createRadialGradient(W * 0.5, H * 0.35, 80, W * 0.5, H * 0.35, W * 0.65);
    glow.addColorStop(0, spec.secondary + "35");
    glow.addColorStop(1, "transparent");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = spec.secondary + "26";
    for (let gx = 40; gx < W; gx += 48) {
      for (let gy = 40; gy < H; gy += 48) {
        ctx.beginPath();
        ctx.arc(gx, gy, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.strokeStyle = spec.secondary + "80";
    ctx.lineWidth = 4;
    ctx.strokeRect(36, 36, W - 72, H - 72);
    ctx.strokeStyle = spec.secondary + "35";
    ctx.lineWidth = 2;
    ctx.strokeRect(52, 52, W - 104, H - 104);
  } else if (style === "tech-hud" || style === "invite-modern") {
    // Crisp architectural grid + top accent bar
    ctx.strokeStyle = spec.secondary + "22";
    ctx.lineWidth = 1.5;
    for (let x = 0; x <= W; x += 60) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
    }
    for (let y = 0; y <= H; y += 60) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
    }
    ctx.fillStyle = spec.primary;
    ctx.fillRect(0, 0, W, 18);
    drawViewfinder(ctx, 42, 42, W - 84, H - 84, 52, spec.primary, 5);
  } else if (style === "laurel-gold" || style === "invite-gala") {
    // Double gold hairline border + corner diamonds
    ctx.strokeStyle = spec.primary;
    ctx.lineWidth = 5;
    ctx.strokeRect(40, 40, W - 80, H - 80);
    ctx.strokeStyle = spec.secondary + "70";
    ctx.lineWidth = 2;
    ctx.strokeRect(58, 58, W - 116, H - 116);
    drawViewfinder(ctx, 76, 76, W - 152, H - 152, 44, spec.secondary, 3);
  } else if (style === "neon-glow") {
    ctx.shadowColor = spec.primary;
    ctx.shadowBlur = 40;
    ctx.strokeStyle = spec.primary;
    ctx.lineWidth = 6;
    ctx.strokeRect(42, 42, W - 84, H - 84);
    ctx.shadowColor = spec.secondary;
    ctx.shadowBlur = 32;
    ctx.strokeStyle = spec.secondary;
    ctx.lineWidth = 3;
    ctx.strokeRect(60, 60, W - 120, H - 120);
  } else if (style === "minimal-arch" || style === "invite-paper") {
    ctx.strokeStyle = spec.primary + "38";
    ctx.lineWidth = 3;
    ctx.strokeRect(44, 44, W - 88, H - 88);
    drawViewfinder(ctx, 64, 64, W - 128, H - 128, 36, spec.secondary, 4);
  } else {
    // ribbon-bold
    ctx.fillStyle = spec.primary;
    ctx.beginPath();
    ctx.moveTo(0, H * 0.72);
    ctx.lineTo(W, H * 0.64);
    ctx.lineTo(W, H);
    ctx.lineTo(0, H);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = spec.secondary + "55";
    ctx.lineWidth = 4;
    ctx.strokeRect(38, 38, W - 76, H - 76);
  }
  ctx.restore();

  // 3. Punch out true transparent photo hole (or draw subtle placeholder if previewing)
  if (photo.enabled) {
    ctx.save();
    ctx.globalCompositeOperation = "destination-out";
    slotPath(ctx, photo, 0);
    ctx.fillStyle = "#000";
    ctx.fill();
    ctx.restore();

    // Crisp decorative border around the punched photo slot
    ctx.save();
    if (style === "neon-glow") {
      ctx.shadowColor = spec.primary;
      ctx.shadowBlur = 28;
    }
    slotPath(ctx, photo, 4);
    ctx.strokeStyle = spec.secondary;
    ctx.lineWidth = 10;
    ctx.stroke();

    slotPath(ctx, photo, 18);
    ctx.strokeStyle = spec.primary + "AA";
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();
  }

  // 4. Typography & Event Ribbon
  if (spec.type === "avatar") {
    // Top badge pill
    if (spec.badge) {
      ctx.save();
      ctx.font = `700 22px ${SANS}`;
      const tw = Math.min(W - 180, ctx.measureText(spec.badge).width + 56);
      ctx.fillStyle = style === "minimal-arch" ? spec.primary : spec.secondary;
      ctx.beginPath();
      ctx.roundRect((W - tw) / 2, 26, tw, 46, 23);
      ctx.fill();
      drawFitText(ctx, spec.badge, W / 2, 50, tw - 32, 22, 700, SANS, style === "minimal-arch" ? "#FFFFFF" : "#111110");
      ctx.restore();
    }

    // Bottom title ribbon band
    ctx.save();
    const bandY = H - 196;
    const bandGrad = ctx.createLinearGradient(0, bandY, W, H);
    bandGrad.addColorStop(0, style === "minimal-arch" ? "#FFFFFFEE" : spec.bgColor + "EE");
    bandGrad.addColorStop(1, style === "minimal-arch" ? "#FFFFFFF5" : spec.primary + "F2");
    ctx.fillStyle = bandGrad;
    ctx.beginPath();
    ctx.roundRect(72, bandY, W - 144, 146, 28);
    ctx.fill();
    ctx.strokeStyle = spec.secondary + "99";
    ctx.lineWidth = 3;
    ctx.stroke();

    drawFitText(ctx, spec.title, W / 2, bandY + 56, W - 210, 48, 800, style === "laurel-gold" ? SERIF : SANS, spec.textColor);
    if (spec.subtitle) {
      drawFitText(ctx, spec.subtitle, W / 2, bandY + 108, W - 220, 24, 500, SANS, style === "minimal-arch" ? "#555550" : spec.secondary);
    }
    ctx.restore();
  } else {
    // Invitation layout
    const titleFont = style === "invite-paper" || style === "invite-gala" ? SERIF : SANS;
    if (spec.badge) {
      drawFitText(ctx, spec.badge, W / 2, 138, W - 200, 26, 700, SANS, spec.secondary);
    }
    drawFitText(ctx, spec.title, W / 2, 228, W - 180, 62, 800, titleFont, spec.textColor);

    // Decorative divider under header
    ctx.save();
    ctx.strokeStyle = spec.secondary + "88";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(W / 2 - 120, 290);
    ctx.lineTo(W / 2 + 120, 290);
    ctx.stroke();
    ctx.restore();

    // Subtle label above guest name zone
    const labelY = photo.enabled ? 824 : 585;
    drawFitText(ctx, "KÍNH MỜI QUÝ KHÁCH", W / 2, labelY, W - 240, 22, 600, SANS, spec.secondary + "CC");

    // Bottom footer / date-time bar
    if (spec.subtitle) {
      ctx.save();
      ctx.fillStyle = spec.primary + "22";
      ctx.beginPath();
      ctx.roundRect(110, H - 190, W - 220, 92, 20);
      ctx.fill();
      ctx.strokeStyle = spec.secondary + "66";
      ctx.lineWidth = 2;
      ctx.stroke();
      drawFitText(ctx, spec.subtitle, W / 2, H - 144, W - 260, 28, 600, SANS, spec.textColor);
      ctx.restore();
    }
  }

  // Optional subtle indicator for preview thumbnails only
  if (previewSamplePhoto && photo.enabled) {
    ctx.save();
    ctx.globalCompositeOperation = "destination-over";
    ctx.fillStyle = "#E5E5E0";
    slotPath(ctx, photo, 0);
    ctx.fill();
    ctx.restore();
  }

  return layout;
}

export async function exportDesignToPng(spec: FrameDesignSpec): Promise<{
  blob: Blob;
  width: number;
  height: number;
  photo: PhotoSlot;
  texts: TextField[];
}> {
  const c = document.createElement("canvas");
  const layout = drawDesignToCanvas(c, spec, false);
  const blob = await new Promise<Blob>((resolve, reject) => {
    c.toBlob((b) => (b ? resolve(b) : reject(new Error("Không xuất được file PNG"))), "image/png");
  });
  return { blob, ...layout };
}
