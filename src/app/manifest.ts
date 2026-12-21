import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "GODA Frame — Quản trị & Studio",
    short_name: "GODA Frame",
    description: "Nền tảng tạo Frame Avatar & Thiệp mời sự kiện — Bảng điều khiển quản trị",
    start_url: "/admin",
    scope: "/",
    display: "standalone",
    background_color: "#F7F6F3",
    theme_color: "#171717",
    orientation: "portrait-primary",
    icons: [
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
