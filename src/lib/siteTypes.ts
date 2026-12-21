import { z } from "zod";

/** Platform-wide branding & homepage content, edited by the Super Admin in /admin/site. */
export const FEATURE_ICONS = ["scan-face", "wand", "shield", "palette", "sparkles", "chart", "globe", "code", "users", "heart", "zap", "camera"] as const;
export type FeatureIcon = (typeof FEATURE_ICONS)[number];

const str = (max: number) => z.string().max(max);
const url = z.string().max(500).refine((v) => v === "" || v.startsWith("/") || /^https:\/\//i.test(v), "Đường dẫn ảnh không hợp lệ");
const color = z.string().regex(/^#[0-9a-fA-F]{6}$/);
const base = { id: str(40), visible: z.boolean() };

export const demoCampaignSchema = z.object({
  label: str(50),
  slug: str(600),
  showDemoLink: z.boolean().default(true),
  showReportLink: z.boolean().default(true),
});

export type DemoCampaignItem = z.infer<typeof demoCampaignSchema>;

/** Extracts a campaign slug from raw slug, /f/<slug>, /embed/<slug>, full URL, or HTML <iframe>/<script> embed code. */
export function extractCampaignSlug(raw: string): string {
  const s = (raw || "").trim();
  if (!s) return "";
  const dataAttr = s.match(/data-campaign=["']([a-z0-9-]+)["']/i);
  if (dataAttr) return dataAttr[1];
  const pathMatch = s.match(/\/(?:f|embed|r)\/([a-z0-9-]+)/i);
  if (pathMatch) return pathMatch[1];
  const plain = s.replace(/^\/+|\/+$/g, "");
  if (/^[a-z0-9-]{3,60}$/i.test(plain)) return plain;
  return "";
}

export const sectionSchema = z.discriminatedUnion("type", [
  z.object({ ...base, type: z.literal("hero"), badge: str(80), title: str(160), highlight: str(60), subtitle: str(400), ctaPrimary: str(40), ctaSecondary: str(40), image: url, campaignSlug: str(600).optional().default(""), autoHot: z.boolean().optional().default(false) }),
  z.object({
    ...base,
    type: z.literal("demo"),
    badge: str(100),
    title: str(160),
    subtitle: str(350),
    campaigns: z.array(demoCampaignSchema).max(5).optional().default([]),
    embedHeight: z.number().int().min(480).max(1100).optional().default(700),
  }),
  z.object({ ...base, type: z.literal("steps"), title: str(120), items: z.array(z.object({ title: str(80), desc: str(240) })).max(6) }),
  z.object({
    ...base,
    type: z.literal("usecases"),
    badge: str(80),
    title: str(160),
    items: z.array(z.object({ tag: str(60), title: str(100), desc: str(260), sample: str(60), accent: color, tint: color })).max(8),
    metrics: z.array(z.object({ value: str(30), label: str(140) })).max(6),
  }),
  z.object({ ...base, type: z.literal("features"), title: str(160), items: z.array(z.object({ icon: z.enum(FEATURE_ICONS), title: str(80), desc: str(240) })).max(12) }),
  z.object({
    ...base,
    type: z.literal("community"),
    badge: str(80),
    title: str(160),
    subtitle: str(300),
    defaultSort: z.enum(["trending", "week", "month"]).default("trending"),
    limit: z.number().int().min(3).max(18).default(6),
  }),
  z.object({
    ...base,
    type: z.literal("pricing"),
    badge: str(80),
    title: str(160),
    subtitle: str(300),
    showPrices: z.boolean().default(true),
    showComparison: z.boolean().default(true),
    actionMode: z.enum(["zalo", "external", "sepay", "hybrid"]).default("zalo"),
    zaloPhone: str(30).default(""),
    zaloButtonText: str(40).default("Liên hệ qua Zalo"),
    externalUrl: str(500).default(""),
    externalButtonText: str(40).default("Mua gói tại GODA"),
    sepayBank: str(40).default(""),
    sepayAccount: str(40).default(""),
    sepayAccountName: str(80).default(""),
    sepayPrefix: str(20).default("GODA"),
    sepayButtonText: str(40).default("Thanh toán QR (SePay)"),
    highlightedPlanId: str(40).default("pro"),
  }),
  z.object({ ...base, type: z.literal("cta"), title: str(160), desc: str(300), button: str(40) }),
  z.object({ ...base, type: z.literal("text"), title: str(160), body: str(2000) }),
  // brand portals only: auto-lists the owner's published campaigns
  z.object({ ...base, type: z.literal("campaigns"), title: str(160), subtitle: str(300) }),
]);

const navHref = z
  .string()
  .max(500)
  .refine((v) => v === "" || v.startsWith("#") || v.startsWith("/") || /^https?:\/\//i.test(v), "Đường dẫn menu không hợp lệ");

export const navItemSchema = z.object({
  label: str(50),
  href: navHref,
  newTab: z.boolean().optional(),
});

export const loginSchema = z.object({
  heading: str(120),
  subheading: str(240),
  badge: str(100),
  title: str(180),
  desc: str(300),
  imageUrl: url,
  bgColor: color,
  textColor: color,
  accentColor: color,
});

export const upgradeSchema = z.object({
  mode: z.enum(["contact", "auto"]).default("contact"),
  contactUrl: z
    .string()
    .max(500)
    .refine((v) => v === "" || /^(https?:\/\/|mailto:|tel:)/i.test(v), "Link nâng cấp không hợp lệ")
    .default("https://zalo.me/"),
  buttonLabel: str(50).default("Liên hệ nâng cấp qua Zalo"),
  note: str(240).default("Liên hệ đội ngũ GODA qua Zalo để được tư vấn và kích hoạt gói phù hợp trong 5 phút."),
});

export type UpgradeSettings = z.infer<typeof upgradeSchema>;

export const DEFAULT_UPGRADE: UpgradeSettings = {
  mode: "contact",
  contactUrl: "https://zalo.me/",
  buttonLabel: "Liên hệ nâng cấp qua Zalo",
  note: "Liên hệ đội ngũ GODA qua Zalo để được tư vấn và kích hoạt gói phù hợp trong 5 phút.",
};

export const siteSchema = z.object({
  brand: z.object({
    name: str(40).min(1),
    slogan: str(80).default(""),
    showNameWithLogo: z.boolean().default(true),
    logoUrl: url,
    iconUrl: url,
    primary: color,
    ink: color,
  }),
  nav: z.array(navItemSchema).max(10).default([]),
  login: loginSchema.default({
    heading: "Chào mừng trở lại",
    subheading: "Đăng nhập để quản lý frame và thiệp mời của bạn.",
    badge: "Studio tạo frame & thiệp mời doanh nghiệp",
    title: "Một đường link. Hàng nghìn nhân viên cùng khoác lên “màu áo” chung.",
    desc: "Frame avatar & thiệp mời mang thương hiệu riêng — AI căn mặt, tách nền ngay trên điện thoại của khách.",
    imageUrl: "",
    bgColor: "#0C0A09",
    textColor: "#FFFFFF",
    accentColor: "#FF5A1F",
  }),
  upgrade: upgradeSchema.default(DEFAULT_UPGRADE),
  sharedDomains: z.array(z.string().trim().toLowerCase().max(120)).max(20).default([]),
  seo: z.object({ title: str(120), description: str(300), ogImage: url }),
  home: z.object({ v: z.number().int().optional(), sections: z.array(sectionSchema).max(20) }),
  footer: str(300),
});

export type NavLinkItem = z.infer<typeof navItemSchema>;
export type LoginSettings = z.infer<typeof loginSchema>;
export type SiteSettings = z.infer<typeof siteSchema>;
export type HomeSection = SiteSettings["home"]["sections"][number];
export type SectionType = HomeSection["type"];

export const DEFAULT_NAV: NavLinkItem[] = [
  { label: "Trải nghiệm demo", href: "#demo", newTab: false },
  { label: "Cách hoạt động", href: "#how", newTab: false },
];

export const DEFAULT_LOGIN: LoginSettings = {
  heading: "Chào mừng trở lại",
  subheading: "Đăng nhập để quản lý frame và thiệp mời của bạn.",
  badge: "Studio tạo frame & thiệp mời doanh nghiệp",
  title: "Một đường link. Hàng nghìn nhân viên cùng khoác lên “màu áo” chung.",
  desc: "Frame avatar & thiệp mời mang thương hiệu riêng — AI căn mặt, tách nền ngay trên điện thoại của khách.",
  imageUrl: "",
  bgColor: "#0C0A09",
  textColor: "#FFFFFF",
  accentColor: "#FF5A1F",
};

export const DEFAULT_DEMO_SECTION: Extract<HomeSection, { type: "demo" }> = {
  id: "demo",
  type: "demo",
  visible: true,
  badge: "Trải nghiệm trực tiếp · Không cần đăng nhập",
  title: "Thử ngay những gì khách hàng và ban tổ chức sẽ thao tác.",
  subtitle: "Bấm thử từng chế độ bên dưới để xem AI tự căn khuôn mặt, tách nền, cá nhân hoá thiệp mời và dựng trọn bộ chiến dịch tự động trong v2.",
  campaigns: [],
  embedHeight: 700,
};

export const DEFAULT_USECASES_SECTION: Extract<HomeSection, { type: "usecases" }> = {
  id: "usecases",
  type: "usecases",
  visible: true,
  badge: "Ứng dụng thực tế",
  title: "Một nền tảng cho mọi chiến dịch lan toả hình ảnh của doanh nghiệp.",
  items: [
    {
      tag: "Truyền thông nội bộ",
      title: "Year End Party & Gala Dinner",
      desc: "Đồng bộ ảnh đại diện toàn công ty trước thềm sự kiện. Hàng trăm nhân sự cùng đổi avatar chỉ trong 1 buổi sáng.",
      sample: "YEP 2026 · Bứt phá",
      accent: "#C8102E",
      tint: "#FFF1F2",
    },
    {
      tag: "Sự kiện & Ra mắt",
      title: "Kick-off, Hội nghị & Ra mắt sản phẩm",
      desc: "Phủ sóng nhận diện đồng bộ trên Facebook, LinkedIn và Zalo với hashtag & caption viết sẵn bởi AI.",
      sample: "Kick-off Q1 · Go Forward",
      accent: "#2346FF",
      tint: "#EFF6FF",
    },
    {
      tag: "Trải nghiệm khách mời",
      title: "Thiệp mời VIP & Workshop cá nhân hoá",
      desc: "Khách tự gõ tên, chức danh và tải thiệp chuẩn thiết kế. Loại bỏ hoàn toàn thao tác xuất file thủ công cho từng người.",
      sample: "Trân trọng kính mời",
      accent: "#B4532A",
      tint: "#FEF7EC",
    },
    {
      tag: "Thương hiệu tuyển dụng",
      title: "Tuyển dụng & Ngày hội văn hoá",
      desc: "Biến mỗi CBNV thành đại sứ thương hiệu nhà tuyển dụng với khung avatar chuyên nghiệp chạy trên tên miền riêng.",
      sample: "We Are Hiring · 2026",
      accent: "#0F9D74",
      tint: "#ECFDF5",
    },
  ],
  metrics: [
    { value: "3 phút", label: "Thiết lập trọn bộ chiến dịch nhờ AI v2" },
    { value: "10 giây", label: "Thời gian khách tạo xong avatar hoặc thiệp mời" },
    { value: "0 ảnh", label: "Dữ liệu khuôn mặt tải lên máy chủ (xử lý tại chỗ)" },
  ],
};

export const DEFAULT_PRICING_SECTION: Extract<HomeSection, { type: "pricing" }> = {
  id: "pricing",
  type: "pricing",
  visible: true,
  badge: "Bảng giá & So sánh gói",
  title: "Lựa chọn gói phù hợp cho sự kiện và doanh nghiệp của bạn.",
  subtitle: "Bắt đầu miễn phí ngay hôm nay, nâng cấp linh hoạt khi quy mô sự kiện lớn hơn.",
  showPrices: true,
  showComparison: true,
  actionMode: "zalo",
  zaloPhone: "",
  zaloButtonText: "Liên hệ qua Zalo",
  externalUrl: "",
  externalButtonText: "Mua gói tại GODA",
  sepayBank: "",
  sepayAccount: "",
  sepayAccountName: "",
  sepayPrefix: "GODA",
  sepayButtonText: "Thanh toán QR (SePay)",
  highlightedPlanId: "pro",
};

export const DEFAULT_COMMUNITY_SECTION: Extract<HomeSection, { type: "community" }> = {
  id: "community",
  type: "community",
  visible: true,
  badge: "Cộng đồng sáng tạo",
  title: "Khung & thiệp đang gây sốt cộng đồng",
  subtitle: "Khám phá, chọn ngay những thiết kế đẹp nhất do cộng đồng chia sẻ — xếp hạng theo Trend, Tuần và Tháng.",
  defaultSort: "trending",
  limit: 6,
};

export const DEFAULT_SITE: SiteSettings = {
  brand: { name: "GODA.Frame", slogan: "", showNameWithLogo: true, logoUrl: "", iconUrl: "", primary: "#FF5A1F", ink: "#0C0A09" },
  nav: DEFAULT_NAV,
  login: DEFAULT_LOGIN,
  upgrade: DEFAULT_UPGRADE,
  sharedDomains: [],
  seo: {
    title: "GODA Frame — Frame avatar & thiệp mời cho doanh nghiệp",
    description: "Tạo trang frame avatar và thiệp mời có thương hiệu riêng trong 5 phút. AI căn mặt, tách nền ngay trên thiết bị. Thống kê lan toả theo thời gian thực.",
    ogImage: "",
  },
  home: {
    v: 4,
    sections: [
      {
        id: "hero", type: "hero", visible: true, badge: "GODA.Frame v2 · Tự động hoá bằng AI",
        title: "Biến mỗi nhân viên thành đại sứ của sự kiện.", highlight: "đại sứ",
        subtitle: "Mô tả sự kiện bằng 1 câu — AI tự dựng trang frame avatar & thiệp mời mang thương hiệu riêng. Gửi một đường link để CBNV, khách mời tạo ảnh trong 10 giây.",
        ctaPrimary: "Tạo chiến dịch với AI", ctaSecondary: "Trải nghiệm demo", image: "", campaignSlug: "", autoHot: false,
      },
      DEFAULT_DEMO_SECTION,
      DEFAULT_COMMUNITY_SECTION,
      {
        id: "how", type: "steps", visible: true, title: "3 bước từ ý tưởng đến hàng nghìn ảnh đồng bộ",
        items: [
          { title: "Mô tả sự kiện & tải frame", desc: "AI tự dựng tiêu đề, bảng màu, hashtag hoặc tự phối màu trực tiếp từ file PNG frame của bạn." },
          { title: "Tinh chỉnh 1 chạm với AI", desc: "Đổi phong cách, viết lại lời dẫn, thêm ô nhập tên có hiệu ứng chữ kiểu Canva và xem trước trực tiếp." },
          { title: "Gửi link & đo lường", desc: "Khách tự tạo ảnh với AI căn mặt, tách nền ngay trên điện thoại. Theo dõi lượt lan toả theo thời gian thực." },
        ],
      },
      DEFAULT_USECASES_SECTION,
      {
        id: "features", type: "features", visible: true, title: "Đủ thông minh để khách thấy “wow”. Đủ đơn giản để ai cũng dùng được.",
        items: [
          { icon: "scan-face", title: "AI căn khuôn mặt", desc: "Nhận diện mặt và tự căn vào giữa khung. Khách không cần kéo thả." },
          { icon: "wand", title: "AI tách nền", desc: "Xoá phông, thay nền màu thương hiệu hoặc làm mờ hậu cảnh kiểu chân dung." },
          { icon: "shield", title: "Ảnh không rời máy", desc: "Toàn bộ xử lý chạy trên trình duyệt của khách. Không lưu ảnh cá nhân lên máy chủ." },
          { icon: "palette", title: "Thương hiệu của bạn", desc: "9 giao diện mẫu, tự thiết kế màu, font, logo, ảnh nền, footer và liên kết." },
          { icon: "globe", title: "Tên miền riêng & nhúng web", desc: "Chạy trên frame.congty.vn hoặc nhúng thẳng vào landing page." },
          { icon: "chart", title: "Đo lường lan toả", desc: "Lượt xem, lượt tạo, tỉ lệ chuyển đổi, thiết bị, nguồn truy cập theo ngày." },
        ],
      },
      DEFAULT_PRICING_SECTION,
      { id: "cta", type: "cta", visible: true, title: "Year End Party, Kick-off, Ngày hội văn hoá, Gala tri ân…", desc: "Mỗi sự kiện nội bộ đều có thể có một “màu áo số” riêng. Bắt đầu miễn phí ngay hôm nay.", button: "Bắt đầu miễn phí" },
    ],
  },
  footer: "© {year} GODA.MEDIA — Truyền thông nội bộ & văn hoá doanh nghiệp",
};

export function newSection(type: SectionType): HomeSection {
  const id = type + "-" + Math.random().toString(36).slice(2, 7);
  switch (type) {
    case "hero": return { ...(DEFAULT_SITE.home.sections[0] as Extract<HomeSection, { type: "hero" }>), id };
    case "demo": return { ...DEFAULT_DEMO_SECTION, id };
    case "steps": return { id, type, visible: true, title: "Quy trình", items: [{ title: "Bước 1", desc: "Mô tả" }, { title: "Bước 2", desc: "Mô tả" }, { title: "Bước 3", desc: "Mô tả" }] };
    case "usecases": return { ...structuredClone(DEFAULT_USECASES_SECTION), id };
    case "features": return { id, type, visible: true, title: "Tính năng", items: [{ icon: "sparkles", title: "Tính năng mới", desc: "Mô tả ngắn" }] };
    case "community": return { ...DEFAULT_COMMUNITY_SECTION, id };
    case "pricing": return { ...DEFAULT_PRICING_SECTION, id };
    case "cta": return { id, type, visible: true, title: "Sẵn sàng bắt đầu?", desc: "Tạo chiến dịch đầu tiên chỉ trong 5 phút.", button: "Dùng miễn phí" };
    case "text": return { id, type, visible: true, title: "Tiêu đề", body: "Nội dung…" };
    case "campaigns": return { id, type, visible: true, title: "Các chiến dịch đang diễn ra", subtitle: "Chọn một chiến dịch để tạo avatar hoặc thiệp mời của bạn." };
  }
}

export const SECTION_LABEL: Record<SectionType, string> = {
  hero: "Banner đầu trang",
  demo: "Demo tương tác",
  steps: "Các bước",
  usecases: "Ứng dụng & chỉ số",
  features: "Lưới tính năng",
  community: "Cộng đồng & Bảng xếp hạng",
  pricing: "Bảng giá & So sánh gói",
  cta: "Khối kêu gọi",
  text: "Đoạn văn tự do",
  campaigns: "Danh sách chiến dịch",
};

export type SiteScope = "platform" | "portal";

/** Starting point for a customer's own brand portal. */
export function defaultPortal(name: string): SiteSettings {
  return {
    brand: { name: name.slice(0, 40) || "Thương hiệu của tôi", slogan: "", showNameWithLogo: true, logoUrl: "", iconUrl: "", primary: "#FF5A1F", ink: "#0C0A09" },
    nav: [],
    login: DEFAULT_LOGIN,
    upgrade: DEFAULT_UPGRADE,
    sharedDomains: [],
    seo: { title: name, description: "Tạo avatar & thiệp mời cho các sự kiện của chúng tôi.", ogImage: "" },
    home: {
      sections: [
        { id: "hero", type: "hero", visible: true, badge: name, title: "Cùng lan toả tinh thần sự kiện", highlight: "lan toả", subtitle: "Chọn một chiến dịch bên dưới, tải ảnh và nhận avatar/thiệp mời mang dấu ấn riêng của bạn chỉ trong vài giây.", ctaPrimary: "Bắt đầu ngay", ctaSecondary: "", image: "", campaignSlug: "", autoHot: false },
        { id: "campaigns", type: "campaigns", visible: true, title: "Các chiến dịch đang diễn ra", subtitle: "" },
      ],
    },
    footer: `© {year} ${name}`,
  };
}
