import type { MetadataRoute } from "next";
import { getCommunityFeed } from "@/lib/community";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = (process.env.NEXT_PUBLIC_APP_URL || "https://khunghinh.app").replace(/\/$/, "");
  const now = new Date();

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${base}/`, lastModified: now, changeFrequency: "daily", priority: 1 },
    { url: `${base}/community`, lastModified: now, changeFrequency: "hourly", priority: 0.9 },
    { url: `${base}/tools`, lastModified: now, changeFrequency: "weekly", priority: 0.85 },
    { url: `${base}/tools/xoa-nen`, lastModified: now, changeFrequency: "monthly", priority: 0.85 },
    { url: `${base}/tools/duc-lo-khung`, lastModified: now, changeFrequency: "monthly", priority: 0.8 },
    { url: `${base}/tools/nen-anh`, lastModified: now, changeFrequency: "monthly", priority: 0.85 },
    { url: `${base}/tools/cat-anh-mxh`, lastModified: now, changeFrequency: "monthly", priority: 0.8 },
    { url: `${base}/tools/tao-qr`, lastModified: now, changeFrequency: "monthly", priority: 0.8 },
    { url: `${base}/tools/tao-link-utm`, lastModified: now, changeFrequency: "monthly", priority: 0.8 },
  ];

  try {
    const feed = await getCommunityFeed({ sort: "trending", limit: 60 });
    const dynamicRoutes: MetadataRoute.Sitemap = feed.items.map((it) => ({
      url: `${base}/f/${it.slug}`,
      lastModified: new Date(it.updatedAt),
      changeFrequency: "weekly",
      priority: 0.75,
    }));
    return [...staticRoutes, ...dynamicRoutes];
  } catch {
    return staticRoutes;
  }
}
