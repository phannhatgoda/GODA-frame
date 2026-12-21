import type { CommunityCategory, TemplateId } from "./types";

export interface CommunityStarter {
  id: string;
  title: string;
  type: "avatar" | "invitation";
  category: CommunityCategory;
  badge: string;
  topText: string;
  bottomText: string;
  hashtag: string;
  primary: string;
  secondary: string;
  background: string;
  text: string;
  template: TemplateId;
}

export const COMMUNITY_STARTERS: CommunityStarter[] = [
  {
    id: "tet-nguyen-dan",
    title: "Chúc Mừng Năm Mới · Tết Đoàn Viên",
    type: "avatar",
    category: "le-hoi",
    badge: "Tết Nguyên Đán",
    topText: "CHÚC MỪNG NĂM MỚI",
    bottomText: "AN KHANG · THỊNH VƯỢNG",
    hashtag: "#ChucMungNamMoi #TetDoanVien",
    primary: "#C8102E",
    secondary: "#F5C542",
    background: "#7F0A1C",
    text: "#FFF6E0",
    template: "festive",
  },
  {
    id: "quoc-te-phu-nu-8-3",
    title: "Chào Mừng Ngày Quốc Tế Phụ Nữ 8/3",
    type: "avatar",
    category: "le-hoi",
    badge: "8/3",
    topText: "HAPPY WOMEN'S DAY",
    bottomText: "RẠNG RỠ & TỎA SÁNG 8/3",
    hashtag: "#HappyWomensDay #8Thang3",
    primary: "#E11D48",
    secondary: "#FBCFE8",
    background: "#FFF1F2",
    text: "#4C0519",
    template: "aura",
  },
  {
    id: "giai-phong-30-4",
    title: "Kỷ Niệm Ngày Giải Phóng Miền Nam 30/4",
    type: "avatar",
    category: "le-hoi",
    badge: "30/4 · 1/5",
    topText: "TỰ HÀO VIỆT NAM",
    bottomText: "KỶ NIỆM 30/4 · 01/5",
    hashtag: "#TuHaoVietNam #30Thang4",
    primary: "#DA251D",
    secondary: "#FFCD00",
    background: "#8B0000",
    text: "#FFFBEB",
    template: "festive",
  },
  {
    id: "quoc-khanh-2-9",
    title: "Chào Mừng Quốc Khánh 2/9 · Tự Hào Việt Nam",
    type: "avatar",
    category: "le-hoi",
    badge: "Quốc khánh 2/9",
    topText: "QUỐC KHÁNH 02/09",
    bottomText: "TỰ HÀO DÂN TỘC VIỆT NAM",
    hashtag: "#QuocKhanh2Thang9 #VietNam",
    primary: "#C8102E",
    secondary: "#FACC15",
    background: "#7F1D1D",
    text: "#FEFCE8",
    template: "festive",
  },
  {
    id: "phu-nu-vn-20-10",
    title: "Tôn Vinh Phụ Nữ Việt Nam 20/10",
    type: "avatar",
    category: "le-hoi",
    badge: "20/10",
    topText: "PHỤ NỮ VIỆT NAM 20/10",
    bottomText: "YÊU THƯƠNG & TRÂN TRỌNG",
    hashtag: "#PhuNuVietNam #20Thang10",
    primary: "#DB2777",
    secondary: "#FDE68A",
    background: "#FDF2F8",
    text: "#500724",
    template: "aura",
  },
  {
    id: "nha-giao-20-11",
    title: "Tri Ân Ngày Nhà Giáo Việt Nam 20/11",
    type: "avatar",
    category: "le-hoi",
    badge: "20/11",
    topText: "TRI ÂN THẦY CÔ 20/11",
    bottomText: "NGÀY NHÀ GIÁO VIỆT NAM",
    hashtag: "#TriAnThayCo #20Thang11",
    primary: "#B45309",
    secondary: "#FDE68A",
    background: "#FFFBEB",
    text: "#451A03",
    template: "paper",
  },
  {
    id: "year-end-party",
    title: "Year End Party · Đêm Tiệc Bứt Phá",
    type: "avatar",
    category: "su-kien",
    badge: "YEP",
    topText: "YEAR END PARTY",
    bottomText: "TÔI ĐÃ SẴN SÀNG BỨT PHÁ",
    hashtag: "#YearEndParty #ButPha",
    primary: "#D97706",
    secondary: "#FDE047",
    background: "#0F172A",
    text: "#F8FAFC",
    template: "studio",
  },
  {
    id: "kickoff-dau-nam",
    title: "Kick-off Đầu Năm · Tăng Tốc Về Đích",
    type: "avatar",
    category: "su-kien",
    badge: "Kick-off",
    topText: "KICK-OFF MEETING",
    bottomText: "SẴN SÀNG CHINH PHỤC MỤC TIÊU",
    hashtag: "#KickOff #ChinhPhucMucTieu",
    primary: "#2563EB",
    secondary: "#38BDF8",
    background: "#EFF6FF",
    text: "#0F172A",
    template: "bold",
  },
  {
    id: "chuyen-doi-so",
    title: "Ngày Hội Chuyển Đổi Số & AI Thực Chiến",
    type: "avatar",
    category: "su-kien",
    badge: "Công nghệ & AI",
    topText: "AI & CHUYỂN ĐỔI SỐ",
    bottomText: "TIÊN PHONG ĐỔI MỚI SÁNG TẠO",
    hashtag: "#ChuyenDoiSo #AIThucChien",
    primary: "#06B6D4",
    secondary: "#A855F7",
    background: "#090D1F",
    text: "#F8FAFC",
    template: "neon",
  },
  {
    id: "giai-chay-the-thao",
    title: "Giải Chạy Bộ & Ngày Hội Thể Thao",
    type: "avatar",
    category: "su-kien",
    badge: "Thể thao",
    topText: "RUN FOR THE FUTURE",
    bottomText: "BỨT TỐC · BỀN BỈ · VỀ ĐÍCH",
    hashtag: "#RunForFuture #GiaiChay",
    primary: "#059669",
    secondary: "#A7F3D0",
    background: "#ECFDF5",
    text: "#064E3B",
    template: "bold",
  },
  {
    id: "dai-hoi-hoi-thao",
    title: "Chào Mừng Đại Hội & Hội Nghị Thường Niên",
    type: "avatar",
    category: "su-kien",
    badge: "Đại hội",
    topText: "ĐẠI HỘI ĐẠI BIỂU",
    bottomText: "ĐOÀN KẾT · DÂN CHỦ · PHÁT TRIỂN",
    hashtag: "#DaiHoi #HoiNghi",
    primary: "#1D4ED8",
    secondary: "#F59E0B",
    background: "#F0F9FF",
    text: "#0C1938",
    template: "bold",
  },
  {
    id: "khai-truong-hong-phat",
    title: "Khai Trương Hồng Phát · Chào Đón Đối Tác",
    type: "avatar",
    category: "thuong-hieu",
    badge: "Khai trương",
    topText: "GRAND OPENING",
    bottomText: "KHAI TRƯƠNG HỒNG PHÁT",
    hashtag: "#GrandOpening #KhaiTruong",
    primary: "#EA580C",
    secondary: "#FDE047",
    background: "#FFF7ED",
    text: "#431407",
    template: "aura",
  },
  {
    id: "tuyen-dung-nhan-tai",
    title: "Chiến Dịch Tuyển Dụng & Thương Hiệu Nhà Tuyển Dụng",
    type: "avatar",
    category: "thuong-hieu",
    badge: "Tuyển dụng",
    topText: "WE ARE HIRING",
    bottomText: "GIA NHẬP ĐỘI NGŨ CÙNG CHÚNG TÔI",
    hashtag: "#WeAreHiring #TuyenDung",
    primary: "#7C3AED",
    secondary: "#F472B6",
    background: "#F5F3FF",
    text: "#2E1065",
    template: "glass",
  },
  {
    id: "ky-niem-thanh-lap",
    title: "Kỷ Niệm Thành Lập Doanh Nghiệp",
    type: "avatar",
    category: "thuong-hieu",
    badge: "Anniversary",
    topText: "HAPPY ANNIVERSARY",
    bottomText: "TỰ HÀO HÀNH TRÌNH PHÁT TRIỂN",
    hashtag: "#Anniversary #TuHao",
    primary: "#0F766E",
    secondary: "#F59E0B",
    background: "#F0FDFA",
    text: "#134E4A",
    template: "bold",
  },
  {
    id: "thiep-gala-vip",
    title: "Thiệp Mời Gala Dinner & Vinh Danh VIP",
    type: "invitation",
    category: "thiep-moi",
    badge: "Thiệp Gala",
    topText: "THƯ MỜI TRÂN TRỌNG",
    bottomText: "GALA DINNER & VINH DANH",
    hashtag: "#GalaDinner #ThuMoiVIP",
    primary: "#B4532A",
    secondary: "#E9D8BF",
    background: "#FBF7F0",
    text: "#2A1A10",
    template: "paper",
  },
  {
    id: "thiep-cuoi-tan-gia",
    title: "Thiệp Mời Tiệc Cưới / Tân Gia / Họp Lớp",
    type: "invitation",
    category: "ca-nhan",
    badge: "Thiệp cá nhân",
    topText: "TRÂN TRỌNG KÍNH MỜI",
    bottomText: "CHUNG VUI CÙNG GIA ĐÌNH CHÚNG TÔI",
    hashtag: "#ThiepMoi #ChungVui",
    primary: "#9F1239",
    secondary: "#FECDD3",
    background: "#FFF1F2",
    text: "#4C0519",
    template: "paper",
  },
];

function escXml(s: string) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

/** Crisp lightweight inline SVG data URL for any starter template (transparent hole for avatar, clean card for invitation). */
export function starterPreviewSvg(st: CommunityStarter): string {
  const p = st.primary;
  const s = st.secondary;
  if (st.type === "invitation") {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 500">
      <rect width="400" height="500" rx="20" fill="${st.background}"/>
      <rect x="16" y="16" width="368" height="468" rx="14" fill="none" stroke="${p}" stroke-width="2" stroke-opacity="0.45"/>
      <rect x="24" y="24" width="352" height="452" rx="10" fill="none" stroke="${p}" stroke-width="1" stroke-opacity="0.22"/>
      <text x="200" y="92" text-anchor="middle" font-family="sans-serif" font-size="13" font-weight="700" letter-spacing="4" fill="${p}">${escXml(st.topText)}</text>
      <line x1="145" y1="112" x2="255" y2="112" stroke="${s}" stroke-width="2"/>
      <text x="200" y="160" text-anchor="middle" font-family="Georgia,serif" font-size="22" font-weight="700" fill="${st.text}">${escXml(st.badge)}</text>
      <rect x="64" y="218" width="272" height="56" rx="12" fill="${p}" fill-opacity="0.08" stroke="${p}" stroke-dasharray="5 4" stroke-opacity="0.4"/>
      <text x="200" y="252" text-anchor="middle" font-family="Georgia,serif" font-size="18" font-weight="700" fill="${p}">Tên Khách Mời</text>
      <text x="200" y="340" text-anchor="middle" font-family="sans-serif" font-size="11" font-weight="600" fill="${st.text}" fill-opacity="0.72">${escXml(st.bottomText)}</text>
      <circle cx="200" cy="415" r="5" fill="${p}"/>
    </svg>`;
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400">
    <defs>
      <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${p}"/>
        <stop offset="100%" stop-color="${s}"/>
      </linearGradient>
      <mask id="hole">
        <rect width="400" height="400" fill="white"/>
        <circle cx="200" cy="192" r="140" fill="black"/>
      </mask>
    </defs>
    <rect width="400" height="400" fill="url(#g)" mask="url(#hole)"/>
    <circle cx="200" cy="192" r="142" fill="none" stroke="${s}" stroke-width="6"/>
    <circle cx="200" cy="192" r="149" fill="none" stroke="#ffffff" stroke-width="2" stroke-opacity="0.5"/>
    <rect x="75" y="18" width="250" height="30" rx="15" fill="#000000" fill-opacity="0.32"/>
    <text x="200" y="38" text-anchor="middle" font-family="sans-serif" font-size="12" font-weight="800" letter-spacing="1.5" fill="#ffffff">${escXml(st.topText)}</text>
    <rect x="44" y="330" width="312" height="44" rx="22" fill="${p}"/>
    <rect x="44" y="330" width="312" height="44" rx="22" fill="none" stroke="${s}" stroke-width="2.5"/>
    <text x="200" y="357" text-anchor="middle" font-family="sans-serif" font-size="13" font-weight="800" letter-spacing="0.8" fill="#ffffff">${escXml(st.bottomText)}</text>
  </svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
