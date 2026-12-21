import type { Metadata } from "next";
import { headers } from "next/headers";
import { HomeView } from "@/components/home/HomeView";
import type { HeroCampaignData } from "@/components/home/HeroInteractiveCard";
import { getUser } from "@/lib/auth";
import { getCommunityFeed } from "@/lib/community";
import { one } from "@/lib/db";
import { getPlans } from "@/lib/plans";
import { getAccess, getSite } from "@/lib/site";
import { getStarterTemplates } from "@/lib/starterTemplates";
import { extractCampaignSlug, type SiteSettings } from "@/lib/siteTypes";
import { defaultConfig, type FrameConfig } from "@/lib/types";

async function isKhungHinhHost() {
  const h = (await headers()).get("host") || "";
  const host = h.split(":")[0].toLowerCase();
  return host === "khunghinh.app" || host === "www.khunghinh.app";
}

export async function generateMetadata(): Promise<Metadata> {
  const [kh, site] = await Promise.all([isKhungHinhHost(), getSite()]);
  if (kh) {
    return {
      title: "KhungHình.app — Tạo Khung Avatar, Thiệp Mời & Công Cụ Xoá Nền AI Miễn Phí",
      description:
        "Tạo khung avatar sự kiện, thiệp mời cá nhân hoá với subdomain đẹp (ten.khunghinh.app), khám phá cộng đồng đang Trend và dùng miễn phí công cụ xoá nền AI, đục lỗ PNG, tạo mã QR.",
    };
  }
  return {
    title: site.seo.title,
    description: site.seo.description,
  };
}

export default async function Home() {
  const [kh, user, site, access, plans, communityFeed, starters] = await Promise.all([
    isKhungHinhHost(),
    getUser(),
    getSite(),
    getAccess(),
    getPlans(),
    getCommunityFeed({ sort: "trending", limit: 6 }).catch(() => undefined),
    getStarterTemplates().catch(() => undefined),
  ]);

  let effectiveSite: SiteSettings = site;
  if (kh) {
    // On khunghinh.app: surface Community & Free SEO Tools prominently in nav and right after Hero
    const nav = [...(site.nav || [])];
    if (!nav.some((n) => n.href === "/community" || n.href === "#community")) {
      nav.unshift({ label: "Cộng đồng", href: "/community", newTab: false });
    }
    if (!nav.some((n) => n.href === "/tools")) {
      nav.push({ label: "Công cụ miễn phí", href: "/tools", newTab: false });
    }

    const sections = [...site.home.sections];
    const commIdx = sections.findIndex((s) => s.type === "community");
    const heroIdx = sections.findIndex((s) => s.type === "hero");
    if (commIdx > heroIdx + 1) {
      const [comm] = sections.splice(commIdx, 1);
      sections.splice(heroIdx >= 0 ? heroIdx + 1 : 0, 0, comm);
    }

    effectiveSite = {
      ...site,
      nav,
      home: { ...site.home, sections },
    };
  }

  const homeJsonLd = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: kh ? "KhungHình.app" : site.brand.name || "GODA.Frame",
    applicationCategory: "DesignApplication",
    operatingSystem: "Web",
    description: kh
      ? "Nền tảng tạo khung avatar, thiệp mời sự kiện, cộng đồng chia sẻ khung hình và bộ 6 công cụ xử lý ảnh AI miễn phí."
      : site.seo.description,
    offers: { "@type": "Offer", price: "0", priceCurrency: "VND" },
  };

  let heroCampaign: HeroCampaignData | null = null;
  const heroSection = site.home.sections.find((s) => s.type === "hero");
  const autoHot = heroSection?.type === "hero" ? Boolean(heroSection.autoHot) : false;
  const heroSlug = heroSection?.type === "hero" ? extractCampaignSlug(heroSection.campaignSlug || "") : "";

  const parseHeroRow = (row: { id: string; slug: string; title: string; config: string }, isHot: boolean): HeroCampaignData => {
    const base = defaultConfig("avatar");
    const parsed = JSON.parse(row.config || "{}") as Partial<FrameConfig>;
    return {
      id: row.id,
      slug: row.slug,
      title: row.title,
      isHot,
      config: {
        ...base,
        ...parsed,
        photo: { ...base.photo, ...(parsed.photo || {}) },
        texts: Array.isArray(parsed.texts) ? parsed.texts : [],
      },
    };
  };

  if (autoHot) {
    try {
      const since = Date.now() - 7 * 86_400_000;
      const hotRow = await one<{ id: string; slug: string; title: string; config: string }>(
        `SELECT c.id, c.slug, c.title, c.config
         FROM campaigns c
         LEFT JOIN events e ON e.campaign_id = c.id AND e.created_at >= ?
         WHERE c.status = 'published' AND c.type = 'avatar'
         GROUP BY c.id
         ORDER BY
           SUM(CASE WHEN e.type = 'download' THEN 3 WHEN e.type = 'view' THEN 1 ELSE 0 END) DESC,
           c.updated_at DESC
         LIMIT 1`,
        [since],
      );
      if (hotRow) heroCampaign = parseHeroRow(hotRow, true);
    } catch {}
  } else if (heroSlug) {
    try {
      const row = await one<{ id: string; slug: string; title: string; config: string }>(
        "SELECT id, slug, title, config FROM campaigns WHERE slug = ? AND status <> 'deleted' LIMIT 1",
        [heroSlug],
      );
      if (row) heroCampaign = parseHeroRow(row, false);
    } catch {}
  }

  // Prefer khunghinh.app subdomain format whenever available in sharedDomains or when visiting khunghinh.app
  const subdomainDomain =
    kh || (site.sharedDomains || []).some((d) => d.toLowerCase() === "khunghinh.app")
      ? "khunghinh.app"
      : "frame.goda.media";

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(homeJsonLd).replace(/</g, "\\u003c") }}
      />
      <HomeView
        site={effectiveSite}
        loggedIn={!!user}
        userId={user?.id}
        plans={plans}
        communityFeed={communityFeed}
        starters={starters}
        heroCampaign={heroCampaign}
        hostDomain={subdomainDomain}
        signupOpen={access.allowSignup}
      />
    </>
  );
}
