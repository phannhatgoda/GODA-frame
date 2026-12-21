import type { Metadata } from "next";
import { headers } from "next/headers";
import { HomeView } from "@/components/home/HomeView";
import { getUser } from "@/lib/auth";
import { getCommunityFeed } from "@/lib/community";
import { getPlans } from "@/lib/plans";
import { getAccess, getSite } from "@/lib/site";
import type { SiteSettings } from "@/lib/siteTypes";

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
  const [kh, user, site, access, plans, communityFeed] = await Promise.all([
    isKhungHinhHost(),
    getUser(),
    getSite(),
    getAccess(),
    getPlans(),
    getCommunityFeed({ sort: "trending", limit: 6 }).catch(() => undefined),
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

  return (
    <HomeView
      site={effectiveSite}
      loggedIn={!!user}
      userId={user?.id}
      plans={plans}
      communityFeed={communityFeed}
      signupOpen={access.allowSignup}
    />
  );
}
