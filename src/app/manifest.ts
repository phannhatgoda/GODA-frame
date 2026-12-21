import type { MetadataRoute } from "next";
import { getSite } from "@/lib/site";

export const dynamic = "force-dynamic";

function versionHash(s: string): string {
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h) ^ s.charCodeAt(i);
  return Math.abs(h).toString(36);
}

export default async function manifest(): Promise<MetadataRoute.Manifest> {
  const site = await getSite();
  const brandName = (site.brand.name || "Frame.GODA").trim();
  const slogan = (site.brand.slogan || "").trim();
  const v = versionHash(`${brandName}|${site.brand.iconUrl || ""}|${site.brand.logoUrl || ""}`);

  return {
    name: slogan ? `${brandName} — ${slogan}` : brandName,
    short_name: brandName,
    description: site.seo.description || "Nền tảng tạo Frame Avatar & Thiệp mời sự kiện",
    start_url: "/admin",
    scope: "/",
    display: "standalone",
    background_color: "#F7F6F3",
    theme_color: site.brand.ink || "#171717",
    orientation: "portrait-primary",
    icons: [
      {
        src: `/api/pwa-icon?size=192&v=${v}`,
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: `/api/pwa-icon?size=512&v=${v}`,
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
