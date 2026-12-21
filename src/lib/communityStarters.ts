import type { CommunityCategory, PhotoSlot, TemplateId } from "./types";

export interface CommunityStarter {
  id: string;
  title: string;
  type: "avatar" | "invitation";
  category: CommunityCategory;
  badge: string;
  frameUrl: string;
  width: number;
  height: number;
  photoSlot?: PhotoSlot;
  hashtag: string;
  primary: string;
  secondary: string;
  background: string;
  text: string;
  template: TemplateId;
  visible: boolean;
}

/**
 * 6 curated, real graphic-design artwork templates (PNGs in /public/samples/starters/).
 * Super Admin can edit, hide, delete, or upload unlimited custom Photoshop/Canva PNG designs in /admin/templates.
 */
export const DEFAULT_STARTER_TEMPLATES: CommunityStarter[] = [
  {
    id: "tet-2026",
    title: "Tết Đoàn Viên · Hoa Mai Ánh Kim",
    type: "avatar",
    category: "le-hoi",
    badge: "Tết Nguyên Đán",
    frameUrl: "/samples/starters/tet-2026.png",
    width: 1024,
    height: 1024,
    photoSlot: { enabled: true, x: 151, y: 152, w: 722, h: 722, shape: "circle", layer: "below" },
    hashtag: "#ChucMungNamMoi #TetDoanVien",
    primary: "#C8102E",
    secondary: "#F5C542",
    background: "#7F0A1C",
    text: "#FFF6E0",
    template: "festive",
    visible: true,
  },
  {
    id: "gala-yep",
    title: "Year End Party · Sân Khấu Ánh Kim 3D",
    type: "avatar",
    category: "su-kien",
    badge: "Year End Party",
    frameUrl: "/samples/starters/gala-yep.png",
    width: 1024,
    height: 1024,
    photoSlot: { enabled: true, x: 217, y: 222, w: 590, h: 590, shape: "circle", layer: "below" },
    hashtag: "#YearEndParty #GalaDinner",
    primary: "#D97706",
    secondary: "#FDE047",
    background: "#0F172A",
    text: "#F8FAFC",
    template: "studio",
    visible: true,
  },
  {
    id: "womens-day",
    title: "Tôn Vinh Phái Đẹp · 8/3 & 20/10",
    type: "avatar",
    category: "le-hoi",
    badge: "8/3 · 20/10",
    frameUrl: "/samples/starters/womens-day.png",
    width: 1024,
    height: 1024,
    photoSlot: { enabled: true, x: 198, y: 198, w: 628, h: 628, shape: "circle", layer: "below" },
    hashtag: "#HappyWomensDay #RangRo",
    primary: "#E11D48",
    secondary: "#FBCFE8",
    background: "#FFF1F2",
    text: "#4C0519",
    template: "aura",
    visible: true,
  },
  {
    id: "tech-ai",
    title: "Hội Nghị Công Nghệ, AI & Kick-off",
    type: "avatar",
    category: "su-kien",
    badge: "Công nghệ & AI",
    frameUrl: "/samples/starters/tech-ai.png",
    width: 1024,
    height: 1024,
    photoSlot: { enabled: true, x: 168, y: 168, w: 688, h: 688, shape: "circle", layer: "below" },
    hashtag: "#ChuyenDoiSo #AIThucChien",
    primary: "#06B6D4",
    secondary: "#A855F7",
    background: "#090D1F",
    text: "#F8FAFC",
    template: "neon",
    visible: true,
  },
  {
    id: "vietnam-pride",
    title: "Tự Hào Việt Nam · 30/4 & Quốc Khánh 2/9",
    type: "avatar",
    category: "le-hoi",
    badge: "30/4 · 2/9",
    frameUrl: "/samples/starters/vietnam-pride.png",
    width: 1024,
    height: 1024,
    photoSlot: { enabled: true, x: 162, y: 163, w: 699, h: 699, shape: "circle", layer: "below" },
    hashtag: "#TuHaoVietNam #QuocKhanh",
    primary: "#DA251D",
    secondary: "#FFCD00",
    background: "#7F1D1D",
    text: "#FEFCE8",
    template: "festive",
    visible: true,
  },
  {
    id: "invitation-gala",
    title: "Thiệp Mời Gala VIP · Giấy Mỹ Thuật Ép Kim",
    type: "invitation",
    category: "thiep-moi",
    badge: "Thiệp Gala VIP",
    frameUrl: "/samples/starters/invitation-gala.png",
    width: 900,
    height: 1200,
    photoSlot: { enabled: false, x: 270, y: 280, w: 360, h: 360, shape: "circle", layer: "below" },
    hashtag: "#GalaDinner #ThuMoiVIP",
    primary: "#B4532A",
    secondary: "#E9D8BF",
    background: "#FBF7F0",
    text: "#2A1A10",
    template: "paper",
    visible: true,
  },
];
