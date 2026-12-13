"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Check,
  Eraser,
  ImagePlus,
  Layers,
  LayoutGrid,
  Plus,
  Sparkles,
  Trash2,
  Type,
  Wand2,
  X,
} from "lucide-react";
import { api, Badge, Button, cx, Field, Input, Segmented, Select, Switch, Textarea, useToast } from "../ui";
import { VoiceMic } from "../VoiceMic";
import { TextEffectsPanel } from "./TextEffects";
import { drawText } from "@/lib/client/textfx";
import { loadImage } from "@/lib/client/render";
import { FONTS, TEXT_FX_DEFAULT, type FontId, type PhotoSlot, type TextField } from "@/lib/types";

interface StudioImageLayer {
  id: string;
  name: string;
  src: string;
  x: number; // center X in canvas px
  y: number; // center Y in canvas px
  scale: number; // 10..150 (% of canvas width)
  rotate: number; // -180..180
  opacity: number; // 10..100
}

interface RealTemplate {
  id: string;
  name: string;
  category: "avatar" | "invitation";
  tag: string;
  artUrl: string;
  width: number;
  height: number;
  photo: PhotoSlot;
  palette: { primary: string; secondary: string; background: string; text: string };
  texts: Array<Partial<TextField> & { defaultValue: string }>;
}

const REAL_TEMPLATES: RealTemplate[] = [
  {
    id: "anniversary-gold",
    name: "Kỷ niệm Hoa Vàng Quý Phái",
    category: "avatar",
    tag: "Kỷ niệm · Vinh danh",
    artUrl: "/templates/anniversary-gold-floral.svg",
    width: 1080,
    height: 1080,
    photo: { enabled: true, x: 184, y: 134, w: 712, h: 712, shape: "circle", layer: "below" },
    palette: { primary: "#D99B26", secondary: "#FDE68A", background: "#1A0E0A", text: "#FFF6E0" },
    texts: [
      { label: "Nhãn trên", defaultValue: "KỶ NIỆM 30 NĂM THÀNH LẬP", x: 540, y: 76, fontSize: 30, font: "be-vietnam", color: "#FDE68A", weight: 700, curve: 18 },
      { label: "Tiêu đề chính", defaultValue: "VỮNG BƯỚC VƯƠN XA", x: 540, y: 916, fontSize: 54, font: "playfair", color: "#FFF4C4", weight: 800, effect: "gradient", gradientTo: "#E5A524" },
      { label: "Dòng phụ", defaultValue: "Bền bỉ kiến tạo · Giá trị vàng son", x: 540, y: 974, fontSize: 26, font: "be-vietnam", color: "#F5D07A", weight: 500 },
    ],
  },
  {
    id: "yep-festive",
    name: "Year End Party Pháo Hoa",
    category: "avatar",
    tag: "Tất niên · Lễ hội",
    artUrl: "/templates/yep-festive-gala.svg",
    width: 1080,
    height: 1080,
    photo: { enabled: true, x: 185, y: 140, w: 710, h: 710, shape: "circle", layer: "below" },
    palette: { primary: "#C8102E", secondary: "#F5C542", background: "#7F1D1D", text: "#FFF6E0" },
    texts: [
      { label: "Nhãn trên", defaultValue: "YEAR END PARTY · 2026", x: 540, y: 78, fontSize: 30, font: "montserrat", color: "#FEF08A", weight: 800 },
      { label: "Tiêu đề chính", defaultValue: "BỨT PHÁ VƯƠN TẦM", x: 540, y: 924, fontSize: 54, font: "be-vietnam", color: "#FFFFFF", weight: 800, effect: "shadow", effectColor: "#450A0A" },
      { label: "Dòng phụ", defaultValue: "Cùng lan toả tinh thần đêm hội", x: 540, y: 980, fontSize: 25, font: "be-vietnam", color: "#FDE047", weight: 500 },
    ],
  },
  {
    id: "tech-hud",
    name: "Kick-off Công Nghệ HUD",
    category: "avatar",
    tag: "Công nghệ · Kick-off",
    artUrl: "/templates/tech-kickoff-hud.svg",
    width: 1080,
    height: 1080,
    photo: { enabled: true, x: 135, y: 120, w: 810, h: 720, shape: "rounded", layer: "below" },
    palette: { primary: "#2346FF", secondary: "#38BDF8", background: "#060B21", text: "#FFFFFF" },
    texts: [
      { label: "Nhãn trên", defaultValue: "KICK-OFF Q1 · 2026", x: 540, y: 66, fontSize: 28, font: "montserrat", color: "#38BDF8", weight: 800 },
      { label: "Tiêu đề chính", defaultValue: "GO FORWARD · AI FIRST", x: 540, y: 930, fontSize: 50, font: "montserrat", color: "#FFFFFF", weight: 800, effect: "neon", effectColor: "#38BDF8" },
      { label: "Dòng phụ", defaultValue: "Đổi mới sáng tạo · Tăng tốc dẫn đầu", x: 540, y: 984, fontSize: 24, font: "be-vietnam", color: "#93C5FD", weight: 500 },
    ],
  },
  {
    id: "emerald-culture",
    name: "Văn Hoá & Tuyển Dụng Xanh",
    category: "avatar",
    tag: "Tuyển dụng · ESG",
    artUrl: "/templates/emerald-culture.svg",
    width: 1080,
    height: 1080,
    photo: { enabled: true, x: 184, y: 134, w: 712, h: 712, shape: "circle", layer: "below" },
    palette: { primary: "#047857", secondary: "#6EE7B7", background: "#022C22", text: "#FFFFFF" },
    texts: [
      { label: "Nhãn trên", defaultValue: "PROUD TEAM MEMBER · 2026", x: 540, y: 76, fontSize: 28, font: "be-vietnam", color: "#A7F3D0", weight: 700 },
      { label: "Tiêu đề chính", defaultValue: "KIẾN TẠO TƯƠNG LAI XANH", x: 540, y: 924, fontSize: 48, font: "be-vietnam", color: "#FFFFFF", weight: 800 },
      { label: "Dòng phụ", defaultValue: "Gia nhập đội ngũ cùng chúng tôi", x: 540, y: 980, fontSize: 25, font: "be-vietnam", color: "#6EE7B7", weight: 500 },
    ],
  },
  {
    id: "invite-gala-royal",
    name: "Thiệp Gala Hoàng Gia VIP",
    category: "invitation",
    tag: "Thiệp mời · Gala",
    artUrl: "/templates/invite-gala-royal.svg",
    width: 1080,
    height: 1350,
    photo: { enabled: true, x: 330, y: 350, w: 420, h: 420, shape: "circle", layer: "below" },
    palette: { primary: "#D99B26", secondary: "#FDE68A", background: "#14110F", text: "#FAFAF9" },
    texts: [
      { label: "Nhãn trên", defaultValue: "TRÂN TRỌNG KÍNH MỜI", x: 540, y: 170, fontSize: 28, font: "be-vietnam", color: "#FDE68A", weight: 600, letterSpacing: 16 },
      { label: "Tiêu đề sự kiện", defaultValue: "GALA TRI ÂN 2026", x: 540, y: 256, fontSize: 64, font: "playfair", color: "#FFF4C4", weight: 800, effect: "gradient", gradientTo: "#D99B26" },
      { label: "Thời gian & Địa điểm", defaultValue: "18:00 · 25.12.2026 · Grand Ballroom", x: 540, y: 1140, fontSize: 28, font: "be-vietnam", color: "#E5D3B3", weight: 500 },
    ],
  },
  {
    id: "invite-workshop-pro",
    name: "Thiệp Hội Nghị Chuyên Nghiệp",
    category: "invitation",
    tag: "Thiệp mời · Workshop",
    artUrl: "/templates/invite-workshop-pro.svg",
    width: 1080,
    height: 1350,
    photo: { enabled: true, x: 330, y: 350, w: 420, h: 420, shape: "rounded", layer: "below" },
    palette: { primary: "#2346FF", secondary: "#0EA5E9", background: "#F4F7FF", text: "#0B1233" },
    texts: [
      { label: "Nhãn trên", defaultValue: "HỘI THẢO CHUYÊN ĐỀ", x: 540, y: 155, fontSize: 26, font: "montserrat", color: "#2346FF", weight: 700, letterSpacing: 14 },
      { label: "Tiêu đề sự kiện", defaultValue: "AI THỰC CHIẾN 2026", x: 540, y: 242, fontSize: 62, font: "be-vietnam", color: "#0B1233", weight: 800 },
      { label: "Thời gian & Địa điểm", defaultValue: "08:30 · Thứ Bảy · Trung tâm Hội nghị", x: 540, y: 1140, fontSize: 28, font: "be-vietnam", color: "#334155", weight: 600 },
    ],
  },
];

const PROMPT_CHIPS = [
  "Frame mừng kỷ niệm 30 năm FPT Telecom, có logo phía trên, nội dung kỷ niệm bên dưới, hoa màu vàng 2 bên tượng trưng cho sự bền bỉ và vàng quý giá",
  "Khung avatar Year End Party 2026 sang trọng, nền đỏ rượu vang, pháo hoa và ánh kim vàng",
  "Thiệp mời Gala Tri Ân khách hàng VIP nền tối, vòm ánh vàng hoàng gia và hoa tinh tế",
  "Khung Kick-off Q1 công ty công nghệ, ánh sáng xanh dương hiện đại, khung bo góc",
];

function makeTextLayer(partial: Partial<TextField> & { defaultValue: string }, idx: number): TextField {
  return {
    id: `txt_${Date.now().toString(36)}_${idx}`,
    label: partial.label || `Dòng chữ ${idx + 1}`,
    placeholder: partial.defaultValue,
    defaultValue: partial.defaultValue,
    x: partial.x ?? 540,
    y: partial.y ?? 920,
    maxWidth: partial.maxWidth ?? 880,
    fontSize: partial.fontSize ?? 48,
    font: partial.font ?? "be-vietnam",
    color: partial.color ?? "#FFFFFF",
    weight: partial.weight ?? 700,
    align: partial.align ?? "center",
    uppercase: partial.uppercase ?? false,
    required: false,
    ...TEXT_FX_DEFAULT,
    ...(partial.effect ? { effect: partial.effect } : {}),
    ...(partial.effectColor ? { effectColor: partial.effectColor } : {}),
    ...(partial.gradientTo ? { gradientTo: partial.gradientTo } : {}),
    ...(partial.curve !== undefined ? { curve: partial.curve } : {}),
    ...(partial.letterSpacing !== undefined ? { letterSpacing: partial.letterSpacing } : {}),
  };
}

/** Remove near-white background from an uploaded logo/sticker JPG so it blends cleanly as a layer. */
async function removeWhiteBg(src: string): Promise<string> {
  const img = await loadImage(src);
  const c = document.createElement("canvas");
  c.width = img.naturalWidth || 512;
  c.height = img.naturalHeight || 512;
  const ctx = c.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(img, 0, 0, c.width, c.height);
  const d = ctx.getImageData(0, 0, c.width, c.height);
  const p = d.data;
  for (let i = 0; i < p.length; i += 4) {
    const r = p[i], g = p[i + 1], b = p[i + 2];
    const min = Math.min(r, g, b);
    if (min > 232) {
      p[i + 3] = 0;
    } else if (min > 205) {
      p[i + 3] = Math.round(((232 - min) / 27) * p[i + 3]);
    }
  }
  ctx.putImageData(d, 0, 0);
  return c.toDataURL("image/png");
}

function drawSlotPath(ctx: CanvasRenderingContext2D, slot: PhotoSlot) {
  ctx.beginPath();
  if (slot.shape === "circle") {
    ctx.ellipse(slot.x + slot.w / 2, slot.y + slot.h / 2, slot.w / 2, slot.h / 2, 0, 0, Math.PI * 2);
  } else if (slot.shape === "rounded") {
    ctx.roundRect(slot.x, slot.y, slot.w, slot.h, Math.min(slot.w, slot.h) * 0.08);
  } else {
    ctx.rect(slot.x, slot.y, slot.w, slot.h);
  }
}

export interface GeneratedFramePayload {
  url: string;
  width: number;
  height: number;
  photo: PhotoSlot;
  texts: TextField[];
  palette: { primary: string; secondary: string; background: string; text: string };
}

export function AiFrameDesigner({
  open,
  defaultType,
  campaignTitle,
  initialPrompt,
  onClose,
  onApply,
}: {
  open: boolean;
  defaultType: "avatar" | "invitation";
  campaignTitle: string;
  initialPrompt?: string;
  onClose: () => void;
  onApply: (payload: GeneratedFramePayload) => void;
}) {
  const toast = useToast();
  const [tab, setTab] = useState<"ai" | "gallery" | "layers">("ai");
  const [filter, setFilter] = useState<"all" | "avatar" | "invitation">("all");
  const [prompt, setPrompt] = useState(initialPrompt || "");
  const [aiBusy, setAiBusy] = useState(false);
  const [applying, setApplying] = useState(false);
  const [syncTheme, setSyncTheme] = useState(true);
  const [aiInfo, setAiInfo] = useState<{ provider: string; imageProvider: string; label: string } | null>(null);
  const [aiOptions, setAiOptions] = useState<
    Array<{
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
    }>
  >([]);
  const [activeOptId, setActiveOptId] = useState<string | null>(null);

  // Studio canvas state
  const initTpl = REAL_TEMPLATES.find((t) => t.category === defaultType) ?? REAL_TEMPLATES[0];
  const [canvasType, setCanvasType] = useState<"avatar" | "invitation">(initTpl.category);
  const [artUrl, setArtUrl] = useState<string>(initTpl.artUrl);
  const [autoPunch, setAutoPunch] = useState(true);
  const [photo, setPhoto] = useState<PhotoSlot>(initTpl.photo);
  const [palette, setPalette] = useState(initTpl.palette);
  const [textLayers, setTextLayers] = useState<TextField[]>(() =>
    initTpl.texts.map((t, i) =>
      makeTextLayer(i === 1 && campaignTitle ? { ...t, defaultValue: campaignTitle.slice(0, 40).toUpperCase() } : t, i),
    ),
  );
  const [imageLayers, setImageLayers] = useState<StudioImageLayer[]>([]);
  const [selId, setSelId] = useState<string | null>(() => textLayers[1]?.id ?? null);
  const [fontTick, setFontTick] = useState(0);

  const previewRef = useRef<HTMLCanvasElement>(null);
  const imgFileRef = useRef<HTMLInputElement>(null);
  const bgFileRef = useRef<HTMLInputElement>(null);

  const W = 1080;
  const H = canvasType === "invitation" ? 1350 : 1080;

  useEffect(() => {
    if (!open) return;
    if (initialPrompt && !prompt.trim()) setPrompt(initialPrompt);
    api<{ provider: string; imageProvider: string; label: string }>("/api/ai/status")
      .then(setAiInfo)
      .catch(() => {});
  }, [open, initialPrompt, prompt]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  // Load Google fonts used by text layers
  useEffect(() => {
    if (!open) return;
    const ids = [...new Set(textLayers.map((t) => t.font))];
    if (!ids.length) return;
    const id = "goda-studio-fonts-" + ids.join("-");
    let link = document.getElementById(id) as HTMLLinkElement | null;
    if (!link) {
      link = document.createElement("link");
      link.id = id;
      link.rel = "stylesheet";
      link.href = `https://fonts.googleapis.com/css2?${ids.map((i) => "family=" + FONTS[i].google).join("&")}&display=swap`;
      document.head.appendChild(link);
    }
    let alive = true;
    Promise.all(textLayers.map((t) => document.fonts.load(`${t.weight} 44px ${FONTS[t.font].css}`).catch(() => {}))).then(
      () => alive && setFontTick((x) => x + 1),
    );
    return () => {
      alive = false;
    };
  }, [open, textLayers]);

  // Composite all layers onto target canvas
  const renderComposite = useCallback(
    async (canvas: HTMLCanvasElement) => {
      canvas.width = W;
      canvas.height = H;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.clearRect(0, 0, W, H);

      // 1. Background / AI Artwork layer
      if (artUrl) {
        try {
          const bgImg = await loadImage(artUrl);
          const scale = Math.max(W / (bgImg.naturalWidth || W), H / (bgImg.naturalHeight || H));
          const dw = (bgImg.naturalWidth || W) * scale;
          const dh = (bgImg.naturalHeight || H) * scale;
          ctx.drawImage(bgImg, (W - dw) / 2, (H - dh) / 2, dw, dh);
        } catch {}
      }

      // 2. True transparent cutout for guest photo slot
      if (photo.enabled && autoPunch) {
        ctx.save();
        ctx.globalCompositeOperation = "destination-out";
        drawSlotPath(ctx, photo);
        ctx.fillStyle = "#000";
        ctx.fill();
        ctx.restore();

        // Crisp metallic inner rim when using raster AI art
        if (artUrl.startsWith("data:") || !artUrl.endsWith(".svg")) {
          ctx.save();
          drawSlotPath(ctx, photo);
          ctx.strokeStyle = palette.secondary || "#FDE68A";
          ctx.lineWidth = 8;
          ctx.stroke();
          ctx.restore();
        }
      }

      // 3. Extra Image / Logo / Sticker layers
      for (const layer of imageLayers) {
        try {
          const img = await loadImage(layer.src);
          const targetW = (W * layer.scale) / 100;
          const aspect = (img.naturalHeight || 1) / Math.max(1, img.naturalWidth || 1);
          const targetH = targetW * aspect;
          ctx.save();
          ctx.globalAlpha = layer.opacity / 100;
          ctx.translate(layer.x, layer.y);
          ctx.rotate((layer.rotate * Math.PI) / 180);
          ctx.drawImage(img, -targetW / 2, -targetH / 2, targetW, targetH);
          ctx.restore();
        } catch {}
      }

      // 4. Canva-styled Curved Text layers
      for (const t of textLayers) {
        let text = (t.defaultValue || "").trim();
        if (!text) continue;
        if (t.uppercase) text = text.toLocaleUpperCase("vi-VN");
        drawText(ctx, t, text, false);
      }
    },
    [W, H, artUrl, photo, autoPunch, palette.secondary, imageLayers, textLayers],
  );

  useEffect(() => {
    if (!open || !previewRef.current) return;
    void renderComposite(previewRef.current);
  }, [open, renderComposite, fontTick]);

  if (!open) return null;

  function loadTemplate(tpl: RealTemplate) {
    setCanvasType(tpl.category);
    setArtUrl(tpl.artUrl);
    setPhoto({ ...tpl.photo });
    setPalette({ ...tpl.palette });
    const nextTexts = tpl.texts.map((t, i) => makeTextLayer(t, i));
    setTextLayers(nextTexts);
    setSelId(nextTexts[1]?.id ?? nextTexts[0]?.id ?? null);
    toast(`Đã tải mẫu "${tpl.name}" — bạn có thể chỉnh chữ, uốn cong & thêm logo!`);
  }

  function applyArtOption(opt: {
    id: string;
    styleName: string;
    dataUrl: string;
    badge: string;
    title: string;
    subtitle: string;
    primary: string;
    secondary: string;
    textColor: string;
  }) {
    setActiveOptId(opt.id);
    setArtUrl(opt.dataUrl);
    setAutoPunch(true);
    setPalette((old) => ({ ...old, primary: opt.primary, secondary: opt.secondary, text: opt.textColor }));
    const nextTexts = [
      makeTextLayer({ label: "Nhãn trên", defaultValue: opt.badge, x: 540, y: 76, fontSize: 28, color: opt.secondary || "#FDE68A", weight: 700, effect: "shadow", effectColor: "#000000" }, 0),
      makeTextLayer({ label: "Tiêu đề chính", defaultValue: opt.title, x: 540, y: canvasType === "invitation" ? 230 : 918, fontSize: 54, font: "playfair", color: opt.textColor, weight: 800, effect: "shadow", effectColor: "#000000" }, 1),
      makeTextLayer({ label: "Dòng phụ", defaultValue: opt.subtitle, x: 540, y: canvasType === "invitation" ? 1140 : 978, fontSize: 26, color: opt.secondary || "#FDE68A", weight: 500, effect: "shadow", effectColor: "#000000" }, 2),
    ];
    setTextLayers(nextTexts);
    setSelId(nextTexts[1].id);
  }

  async function generateRealAiArt(override?: string) {
    const p = (override ?? prompt).trim();
    if (p.length < 3) return;
    if (override) setPrompt(override);
    setAiBusy(true);
    try {
      const res = await api<{
        options: Array<{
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
        }>;
      }>("/api/ai/generate-art", {
        method: "POST",
        json: { prompt: p, type: canvasType, slotShape: photo.shape },
      });
      const opts = res.options || [];
      setAiOptions(opts);
      if (opts[0]) applyArtOption(opts[0]);
      toast(`Đã tạo ${opts.length} phương án thiết kế sắc nét — chọn phương án bạn ưng ý nhất!`);
    } catch (e) {
      toast((e as Error).message || "Không tạo được thiết kế AI", "bad");
    } finally {
      setAiBusy(false);
    }
  }

  function addImageLayer(file?: File) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const src = String(reader.result || "");
      const id = "img_" + Date.now().toString(36);
      setImageLayers((prev) => [
        ...prev,
        { id, name: file.name.replace(/\.\w+$/, "").slice(0, 22), src, x: 540, y: 120, scale: 26, rotate: 0, opacity: 100 },
      ]);
      setSelId(id);
      setTab("layers");
      toast("Đã thêm lớp ảnh/logo! Bạn có thể kéo vị trí hoặc bấm Tách nền trắng.");
    };
    reader.readAsDataURL(file);
  }

  function uploadCustomBg(file?: File) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setArtUrl(String(reader.result || ""));
      setAutoPunch(true);
      toast("Đã thay nền thiết kế bằng ảnh của bạn");
    };
    reader.readAsDataURL(file);
  }

  function addTextLayer() {
    const t = makeTextLayer({ label: `Chữ ${textLayers.length + 1}`, defaultValue: "Nội dung mới", x: 540, y: 540, fontSize: 44, color: "#FFFFFF", effect: "shadow", effectColor: "#000000" }, textLayers.length);
    setTextLayers((prev) => [...prev, t]);
    setSelId(t.id);
    setTab("layers");
  }

  const updText = (id: string, p: Partial<TextField>) => setTextLayers((prev) => prev.map((t) => (t.id === id ? { ...t, ...p } : t)));
  const updImg = (id: string, p: Partial<StudioImageLayer>) => setImageLayers((prev) => prev.map((l) => (l.id === id ? { ...l, ...p } : l)));

  function moveImgOrder(id: string, dir: -1 | 1) {
    setImageLayers((prev) => {
      const idx = prev.findIndex((x) => x.id === id);
      const next = idx + dir;
      if (idx < 0 || next < 0 || next >= prev.length) return prev;
      const copy = [...prev];
      [copy[idx], copy[next]] = [copy[next], copy[idx]];
      return copy;
    });
  }

  async function applyFinalFrame() {
    setApplying(true);
    try {
      const exportCanvas = document.createElement("canvas");
      await renderComposite(exportCanvas);
      const blob = await new Promise<Blob>((resolve, reject) => {
        exportCanvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Không xuất được file PNG"))), "image/png");
      });
      const fd = new FormData();
      fd.append("file", blob, `studio-frame-${Date.now()}.png`);
      const { url } = await api<{ url: string }>("/api/upload", { method: "POST", body: fd });

      // For invitations, automatically provide guest-editable name & role fields
      const guestTexts: TextField[] =
        canvasType === "invitation"
          ? [
              makeTextLayer({ label: "Họ và tên khách", defaultValue: "", placeholder: "Nguyễn Minh Anh", x: 540, y: 895, fontSize: 58, font: "playfair", color: palette.text, weight: 700 }, 10),
              makeTextLayer({ label: "Chức danh / Đơn vị", defaultValue: "", placeholder: "Trưởng phòng Truyền thông", x: 540, y: 970, fontSize: 30, font: "be-vietnam", color: palette.secondary, weight: 500 }, 11),
            ]
          : [];

      onApply({
        url,
        width: W,
        height: H,
        photo: { ...photo, layer: "below" },
        texts: guestTexts,
        palette: syncTheme ? palette : { primary: "", secondary: "", background: "", text: "" },
      });
      toast("Đã xuất khung PNG trong suốt độ phân giải cao và áp dụng vào chiến dịch!");
      onClose();
    } catch (e) {
      toast((e as Error).message || "Không thể áp dụng khung", "bad");
    } finally {
      setApplying(false);
    }
  }

  const selText = textLayers.find((t) => t.id === selId) ?? null;
  const selImg = imageLayers.find((l) => l.id === selId) ?? null;
  const filteredTemplates = REAL_TEMPLATES.filter((t) => filter === "all" || t.category === filter);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/60 p-2 backdrop-blur-sm sm:p-5">
      <div className="flex h-[94dvh] w-full max-w-6xl flex-col overflow-hidden rounded-[24px] border border-line bg-canvas shadow-lift animate-pop">
        {/* Top bar */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-line bg-white px-5 py-3">
          <div className="flex items-center gap-2.5">
            <span className="grid size-9 place-items-center rounded-xl bg-brand-50 text-brand">
              <Sparkles className="size-4" />
            </span>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-bold text-ink sm:text-base">Studio thiết kế Khung & Thiệp bằng AI</h2>
                {aiInfo && (
                  <Badge tone={aiInfo.provider === "none" ? "warn" : "ok"}>
                    {aiInfo.provider === "none" ? `Ảnh AI: ${aiInfo.imageProvider}` : aiInfo.label}
                  </Badge>
                )}
              </div>
              <p className="text-xs text-ink-3">Vẽ ảnh nghệ thuật AI thật · Chỉnh chữ uốn cong & 12 hiệu ứng · Quản lý nhiều lớp ảnh & logo</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Segmented
              value={canvasType}
              onChange={(v) => {
                setCanvasType(v);
                setPhoto(
                  v === "invitation"
                    ? { enabled: true, x: 330, y: 350, w: 420, h: 420, shape: "circle", layer: "below" }
                    : { enabled: true, x: 184, y: 134, w: 712, h: 712, shape: "circle", layer: "below" },
                );
              }}
              options={[
                { value: "avatar", label: "Avatar 1:1" },
                { value: "invitation", label: "Thiệp 4:5" },
              ]}
            />
            <button type="button" onClick={onClose} className="cursor-pointer rounded-xl p-2 text-ink-3 hover:bg-surface-2 hover:text-ink" aria-label="Đóng">
              <X className="size-5" />
            </button>
          </div>
        </div>

        {/* Main 2-pane studio (Left controls scroll independently, Right live canvas stays fixed!) */}
        <div className="grid min-h-0 flex-1 lg:grid-cols-[460px_minmax(0,1fr)] xl:grid-cols-[500px_minmax(0,1fr)]">
          {/* Left Panel */}
          <div className="flex min-h-0 flex-col border-b border-line bg-white lg:border-b-0 lg:border-r">
            <div className="shrink-0 border-b border-line-subtle px-4 py-3">
              <Segmented
                className="w-full"
                value={tab}
                onChange={setTab}
                options={[
                  { value: "ai", label: <span className="inline-flex items-center gap-1.5"><Wand2 className="size-3.5" /> Vẽ AI</span> },
                  { value: "gallery", label: <span className="inline-flex items-center gap-1.5"><LayoutGrid className="size-3.5" /> Kho mẫu ({REAL_TEMPLATES.length})</span> },
                  { value: "layers", label: <span className="inline-flex items-center gap-1.5"><Layers className="size-3.5" /> Lớp & Chữ ({textLayers.length + imageLayers.length})</span> },
                ]}
              />
            </div>

            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4">
              {tab === "ai" && (
                <>
                  <div className="space-y-3 rounded-2xl border border-line bg-canvas p-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-ink">Mô tả chi tiết khung/thiệp bạn muốn AI vẽ ảnh thật</span>
                      <VoiceMic label="Nói lệnh" value={prompt} onValueChange={setPrompt} />
                    </div>
                    <Textarea
                      rows={3}
                      value={prompt}
                      onChange={(e) => setPrompt(e.target.value)}
                      placeholder="VD: Frame mừng kỷ niệm 30 năm FPT Telecom, có logo phía trên, nội dung kỷ niệm bên dưới, hoa màu vàng 2 bên tượng trưng cho sự bền bỉ và vàng quý giá..."
                      className="text-sm"
                    />
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] text-ink-3">Kéo góc dưới bên phải ô nhập để mở rộng thêm</span>
                      <Button onClick={() => generateRealAiArt()} loading={aiBusy} disabled={prompt.trim().length < 3}>
                        <Sparkles className="size-4" /> AI vẽ 3 phương án
                      </Button>
                    </div>
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {PROMPT_CHIPS.map((chip) => (
                        <button
                          key={chip}
                          type="button"
                          disabled={aiBusy}
                          onClick={() => setPrompt(chip)}
                          className="cursor-pointer rounded-full border border-line bg-white px-2.5 py-1 text-left text-[11px] text-ink-2 transition hover:border-brand/45 hover:text-ink"
                        >
                          {chip.slice(0, 48)}…
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Quick layer actions right on AI tab */}
                  <div className="grid grid-cols-2 gap-2">
                    <Button variant="secondary" size="sm" onClick={() => imgFileRef.current?.click()}>
                      <ImagePlus className="size-3.5 text-brand" /> Thêm Logo / Ảnh lớp
                    </Button>
                    <Button variant="secondary" size="sm" onClick={() => bgFileRef.current?.click()}>
                      <Layers className="size-3.5 text-brand" /> Tải nền riêng
                    </Button>
                  </div>

                  {/* Photo hole quick settings */}
                  <div className="space-y-3 rounded-2xl border border-line bg-white p-4">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-ink">Ô ảnh trong suốt cho khách</span>
                      <Switch checked={photo.enabled} onChange={(v) => setPhoto((p) => ({ ...p, enabled: v }))} />
                    </div>
                    {photo.enabled && (
                      <div className="space-y-3">
                        <Segmented
                          className="w-full"
                          value={photo.shape}
                          onChange={(v) => setPhoto((p) => ({ ...p, shape: v }))}
                          options={[
                            { value: "circle", label: "Hình tròn" },
                            { value: "rounded", label: "Bo góc" },
                            { value: "rect", label: "Hình vuông" },
                          ]}
                        />
                        <label className="flex items-center justify-between text-xs text-ink-2">
                          <span>Tự đục lỗ trong suốt giữa khung ảnh AI</span>
                          <Switch checked={autoPunch} onChange={setAutoPunch} />
                        </label>
                      </div>
                    )}
                  </div>
                </>
              )}

              {tab === "gallery" && (
                <div className="space-y-3">
                  <div className="flex items-center gap-1.5">
                    {(
                      [
                        ["all", "Tất cả"],
                        ["avatar", "Frame Avatar"],
                        ["invitation", "Thiệp mời"],
                      ] as const
                    ).map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setFilter(id)}
                        className={cx(
                          "cursor-pointer rounded-full border px-3 py-1 text-xs font-medium transition",
                          filter === id ? "border-ink bg-ink text-white" : "border-line bg-canvas text-ink-2 hover:bg-white",
                        )}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    {filteredTemplates.map((tpl) => {
                      const active = artUrl === tpl.artUrl;
                      return (
                        <button
                          key={tpl.id}
                          type="button"
                          onClick={() => loadTemplate(tpl)}
                          className={cx(
                            "group relative cursor-pointer overflow-hidden rounded-2xl border p-2 text-left transition",
                            active ? "border-brand bg-brand-50/35 ring-1 ring-brand/25" : "border-line bg-canvas/50 hover:border-ink-3/40 hover:bg-white",
                          )}
                        >
                          <div className="checker overflow-hidden rounded-xl border border-line-subtle">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={tpl.artUrl} alt={tpl.name} className={cx("w-full object-cover", tpl.category === "invitation" ? "aspect-[4/5]" : "aspect-square")} />
                          </div>
                          <div className="mt-2 truncate text-xs font-semibold text-ink">{tpl.name}</div>
                          <div className="text-[10.5px] text-ink-3">{tpl.tag}</div>
                          {active && (
                            <span className="absolute right-3 top-3 grid size-5 place-items-center rounded-full bg-brand text-white shadow">
                              <Check className="size-3" />
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {tab === "layers" && (
                <div className="space-y-4">
                  {/* Add layer buttons */}
                  <div className="flex flex-wrap gap-2">
                    <Button size="sm" variant="secondary" onClick={addTextLayer}>
                      <Plus className="size-3.5" /> Thêm lớp chữ
                    </Button>
                    <Button size="sm" variant="secondary" onClick={() => imgFileRef.current?.click()}>
                      <ImagePlus className="size-3.5 text-brand" /> Thêm lớp Logo / Ảnh
                    </Button>
                  </div>

                  {/* Layer chips */}
                  <div className="flex flex-wrap gap-1.5">
                    {imageLayers.map((l) => (
                      <button
                        key={l.id}
                        type="button"
                        onClick={() => setSelId(l.id)}
                        className={cx(
                          "inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition",
                          selId === l.id ? "bg-brand text-white" : "border border-line bg-canvas text-ink-2 hover:bg-white",
                        )}
                      >
                        <ImagePlus className="size-3" /> {l.name}
                      </button>
                    ))}
                    {textLayers.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setSelId(t.id)}
                        className={cx(
                          "inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition",
                          selId === t.id ? "bg-ink text-white" : "border border-line bg-canvas text-ink-2 hover:bg-white",
                        )}
                      >
                        <Type className="size-3" /> {t.label}
                      </button>
                    ))}
                  </div>

                  {/* Selected Image / Logo Layer Inspector */}
                  {selImg && (
                    <div className="space-y-3 rounded-2xl border border-line bg-canvas p-4">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-ink">Lớp ảnh: {selImg.name}</span>
                        <div className="flex items-center gap-1">
                          <button type="button" onClick={() => moveImgOrder(selImg.id, 1)} className="cursor-pointer rounded-lg border border-line bg-white p-1 text-ink-2 hover:text-ink" title="Đưa lên trên"><ArrowUp className="size-3.5" /></button>
                          <button type="button" onClick={() => moveImgOrder(selImg.id, -1)} className="cursor-pointer rounded-lg border border-line bg-white p-1 text-ink-2 hover:text-ink" title="Đưa xuống dưới"><ArrowDown className="size-3.5" /></button>
                          <button type="button" onClick={() => { setImageLayers((p) => p.filter((x) => x.id !== selImg.id)); setSelId(null); }} className="cursor-pointer rounded-lg border border-red-200 bg-white p-1 text-bad hover:bg-red-50" title="Xoá lớp"><Trash2 className="size-3.5" /></button>
                        </div>
                      </div>
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={async () => {
                          const clean = await removeWhiteBg(selImg.src);
                          updImg(selImg.id, { src: clean });
                          toast("Đã tách nền trắng cho lớp logo/ảnh!");
                        }}
                      >
                        <Eraser className="size-3.5 text-brand" /> Tách nền trắng logo (1 chạm)
                      </Button>
                      <div className="grid grid-cols-2 gap-3">
                        <Field label={`Vị trí ngang X: ${Math.round(selImg.x)}`}>
                          <input type="range" min={0} max={W} value={selImg.x} onChange={(e) => updImg(selImg.id, { x: +e.target.value })} className="mt-2 w-full" />
                        </Field>
                        <Field label={`Vị trí dọc Y: ${Math.round(selImg.y)}`}>
                          <input type="range" min={0} max={H} value={selImg.y} onChange={(e) => updImg(selImg.id, { y: +e.target.value })} className="mt-2 w-full" />
                        </Field>
                        <Field label={`Kích thước: ${selImg.scale}%`}>
                          <input type="range" min={8} max={120} value={selImg.scale} onChange={(e) => updImg(selImg.id, { scale: +e.target.value })} className="mt-2 w-full" />
                        </Field>
                        <Field label={`Xoay: ${selImg.rotate}°`}>
                          <input type="range" min={-180} max={180} value={selImg.rotate} onChange={(e) => updImg(selImg.id, { rotate: +e.target.value })} className="mt-2 w-full" />
                        </Field>
                      </div>
                    </div>
                  )}

                  {/* Selected Text Layer Inspector (Full Canva-style Fonts, Curve & 12 Effects!) */}
                  {selText && (
                    <div className="space-y-3 rounded-2xl border border-line bg-white p-4">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-ink">Chỉnh lớp chữ: {selText.label}</span>
                        <Button
                          variant="danger"
                          size="sm"
                          onClick={() => {
                            setTextLayers((p) => p.filter((x) => x.id !== selText.id));
                            setSelId(null);
                          }}
                        >
                          <Trash2 className="size-3.5" /> Xoá chữ
                        </Button>
                      </div>
                      <Field label="Nội dung hiển thị trên khung">
                        <Input value={selText.defaultValue} onChange={(e) => updText(selText.id, { defaultValue: e.target.value })} className="h-9 text-sm" />
                      </Field>
                      <div className="grid grid-cols-2 gap-3">
                        <Field label="Font chữ">
                          <Select value={selText.font} onChange={(e) => updText(selText.id, { font: e.target.value as FontId })}>
                            {(Object.keys(FONTS) as FontId[]).map((f) => (
                              <option key={f} value={f}>{FONTS[f].label}</option>
                            ))}
                          </Select>
                        </Field>
                        <Field label="Màu chữ">
                          <div className="flex items-center gap-2 rounded-xl border border-line p-1">
                            <input type="color" value={selText.color} onChange={(e) => updText(selText.id, { color: e.target.value })} className="h-8 w-10" />
                            <span className="font-mono text-xs text-ink-3">{selText.color}</span>
                          </div>
                        </Field>
                        <Field label={`Cỡ chữ: ${Math.round(selText.fontSize)}px`}>
                          <input type="range" min={16} max={120} value={selText.fontSize} onChange={(e) => updText(selText.id, { fontSize: +e.target.value })} className="mt-2 w-full" />
                        </Field>
                        <Field label={`Vị trí dọc Y: ${Math.round(selText.y)}`}>
                          <input type="range" min={30} max={H - 30} value={selText.y} onChange={(e) => updText(selText.id, { y: +e.target.value })} className="mt-2 w-full" />
                        </Field>
                        <Field label={`Vị trí ngang X: ${Math.round(selText.x)}`}>
                          <input type="range" min={60} max={W - 60} value={selText.x} onChange={(e) => updText(selText.id, { x: +e.target.value })} className="mt-2 w-full" />
                        </Field>
                        <label className="flex items-center gap-2 self-end pb-1 text-xs font-medium text-ink-2">
                          <Switch checked={selText.uppercase} onChange={(v) => updText(selText.id, { uppercase: v })} /> In hoa
                        </label>
                      </div>
                      {/* Reuse exact Canva-style TextEffectsPanel (12 effects + Curve + Spacing!) */}
                      <TextEffectsPanel t={selText} upd={(p) => updText(selText.id, p)} />
                    </div>
                  )}
                </div>
              )}

              <input ref={imgFileRef} type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" className="hidden" onChange={(e) => { addImageLayer(e.target.files?.[0]); e.target.value = ""; }} />
              <input ref={bgFileRef} type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" className="hidden" onChange={(e) => { uploadCustomBg(e.target.files?.[0]); e.target.value = ""; }} />
            </div>
          </div>

          {/* Right Fixed Live Canvas Preview */}
          <div className="flex min-h-0 flex-col justify-between bg-surface-2 p-4 sm:p-6">
            <div className="flex min-h-0 flex-1 flex-col items-center justify-center">
              <div className="mb-2 flex items-center gap-2 text-xs font-medium text-ink-3">
                <span>Bản vẽ PNG trong suốt trực tiếp ({W}×{H}px)</span>
              </div>
              <div
                className="checker relative overflow-hidden rounded-2xl border border-line shadow-lift"
                style={{
                  width: `min(100%, ${aiOptions.length > 0 ? "340px" : "410px"}, calc((94dvh - ${aiOptions.length > 0 ? "21rem" : "15rem"}) * ${W / H}))`,
                }}
              >
                <canvas ref={previewRef} className={cx("block w-full", canvasType === "invitation" ? "aspect-[4/5]" : "aspect-square")} />
              </div>

              {aiOptions.length > 0 ? (
                <div className="mt-3 w-full max-w-[440px]">
                  <div className="mb-1.5 flex items-center justify-between text-[11px] font-medium text-ink-3">
                    <span>Chọn 1 trong 3 phương án AI vừa vẽ:</span>
                    <button type="button" onClick={() => generateRealAiArt()} disabled={aiBusy} className="cursor-pointer text-brand hover:underline disabled:opacity-50">
                      Vẽ lại 3 mẫu mới
                    </button>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {aiOptions.map((opt, idx) => {
                      const active = activeOptId === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => applyArtOption(opt)}
                          className={cx(
                            "cursor-pointer overflow-hidden rounded-xl border p-1.5 text-left transition",
                            active ? "border-brand bg-brand-50/40 ring-1 ring-brand/30" : "border-line bg-white hover:border-ink-3/45",
                          )}
                        >
                          <div className="checker overflow-hidden rounded-lg">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={opt.dataUrl} alt={opt.styleName} className="aspect-square w-full object-cover" />
                          </div>
                          <div className="mt-1 truncate text-[10.5px] font-semibold text-ink">
                            #{idx + 1} · {opt.styleName}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <p className="mt-2.5 text-center text-[11.5px] text-ink-3">
                  Chuyển sang tab <b>Lớp & Chữ</b> để uốn cong chữ, thêm logo công ty, tách nền logo và dùng 12 hiệu ứng chữ.
                </p>
              )}
            </div>

            <div className="mt-4 flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
              <label className="flex items-center gap-2 text-xs text-ink-2">
                <Switch checked={syncTheme} onChange={setSyncTheme} />
                <span>Đồng bộ màu trang theo khung</span>
              </label>
              <div className="flex gap-2">
                <Button variant="secondary" onClick={onClose}>Huỷ</Button>
                <Button loading={applying} onClick={applyFinalFrame}>
                  <Sparkles className="size-4" /> Xuất PNG & áp dụng vào chiến dịch
                </Button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
