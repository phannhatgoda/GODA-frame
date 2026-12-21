import fs from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { getSite } from "@/lib/site";
import { readAsset } from "@/lib/storage";

export const dynamic = "force-dynamic";

async function loadSourceBuffer(url: string): Promise<Buffer | null> {
  const clean = url.trim();
  if (!clean) return null;

  // Local uploaded asset (/api/files/xxxx.png)
  if (clean.startsWith("/api/files/")) {
    const fileName = clean.slice("/api/files/".length).split("?")[0];
    const asset = await readAsset(fileName);
    return asset?.buf ?? null;
  }

  // Static public file (/...)
  if (clean.startsWith("/") && !clean.startsWith("//")) {
    try {
      const safeRel = path.normalize(clean).replace(/^(\.\.(\/|\\|$))+/, "");
      return await fs.readFile(path.join(process.cwd(), "public", safeRel));
    } catch {
      return null;
    }
  }

  // Remote HTTPS image (e.g. Cloudflare R2 Public CDN URL)
  if (/^https:\/\//i.test(clean)) {
    try {
      const res = await fetch(clean, { next: { revalidate: 3600 } });
      if (!res.ok) return null;
      return Buffer.from(await res.arrayBuffer());
    } catch {
      return null;
    }
  }

  return null;
}

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const rawSize = Number(searchParams.get("size") || "192");
  const size = rawSize >= 384 ? 512 : 192;

  const site = await getSite();
  const srcUrl = site.brand.iconUrl || site.brand.logoUrl || "";

  try {
    const srcBuf = await loadSourceBuffer(srcUrl);
    if (srcBuf) {
      // Pad nicely inside a crisp square canvas so non-square logos never get stretched or clipped
      const pad = Math.round(size * 0.08);
      const inner = size - pad * 2;
      const resized = await sharp(srcBuf)
        .resize(inner, inner, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
        .png()
        .toBuffer();

      const out = await sharp({
        create: {
          width: size,
          height: size,
          channels: 4,
          background: { r: 23, g: 23, b: 23, alpha: 1 },
        },
      })
        .composite([{ input: resized, left: pad, top: pad }])
        .png()
        .toBuffer();

      return new Response(new Uint8Array(out), {
        headers: {
          "Content-Type": "image/png",
          "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400",
        },
      });
    }
  } catch (e) {
    console.error("[pwa-icon] resize failed:", e);
  }

  // Fallback to bundled default icon
  const fallback = await fs.readFile(path.join(process.cwd(), "public", "icons", `icon-${size}.png`));
  return new Response(new Uint8Array(fallback), {
    headers: {
      "Content-Type": "image/png",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
