import "server-only";
import { ImageResponse } from "next/og";
import type { CampaignPublic } from "./types";
import type { CampaignGuest } from "./guests";
import { readAsset, saveImage } from "./storage";

async function fetchAsDataUrl(url: string): Promise<string> {
  if (!url) return "";
  try {
    if (url.startsWith("/api/files/")) {
      const f = await readAsset(url.replace("/api/files/", ""));
      if (!f) return "";
      return `data:${f.mime};base64,${f.buf.toString("base64")}`;
    }
    if (!/^https:\/\//i.test(url)) return "";
    const res = await fetch(url, { redirect: "follow", signal: AbortSignal.timeout(12_000) });
    if (!res.ok) return "";
    const mime = res.headers.get("content-type")?.split(";")[0] || "image/jpeg";
    if (!mime.startsWith("image/")) return "";
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length > 6 * 1024 * 1024) return "";
    return `data:${mime};base64,${buf.toString("base64")}`;
  } catch {
    return "";
  }
}

/**
 * Renders a personalized guest card PNG on the server using Next.js ImageResponse (Satori)
 * and persists it to R2 / storage. Used for real-time Webhook auto-send when the organizer's browser is closed.
 */
export async function renderGuestCardServer(
  campaign: CampaignPublic & { owner_id: string },
  guest: CampaignGuest,
): Promise<{ url: string; buf: Buffer; mime: string }> {
  const cfg = campaign.config;
  const W = Math.min(1200, Math.max(400, cfg.width || 1080));
  const scale = W / Math.max(1, cfg.width || 1080);
  const H = Math.round((cfg.height || 1080) * scale);

  const [frameData, photoData] = await Promise.all([
    fetchAsDataUrl(cfg.frameUrl),
    fetchAsDataUrl(guest.photo_url),
  ]);

  const p = cfg.photo;
  const px = Math.round(p.x * scale);
  const py = Math.round(p.y * scale);
  const pw = Math.round(p.w * scale);
  const ph = Math.round(p.h * scale);
  const pRadius = p.shape === "circle" ? "9999px" : p.shape === "rounded" ? `${Math.round(Math.min(pw, ph) * 0.14)}px` : "0px";

  const photoNode =
    p.enabled && photoData ? (
      <div
        style={{
          position: "absolute",
          left: px,
          top: py,
          width: pw,
          height: ph,
          borderRadius: pRadius,
          overflow: "hidden",
          display: "flex",
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={photoData}
          alt=""
          style={{ width: "100%", height: "100%", objectFit: "cover" }}
        />
      </div>
    ) : null;

  const frameNode = frameData ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={frameData}
      alt=""
      style={{ position: "absolute", left: 0, top: 0, width: W, height: H, objectFit: "cover" }}
    />
  ) : null;

  const imgRes = new ImageResponse(
    (
      <div
        style={{
          position: "relative",
          width: W,
          height: H,
          display: "flex",
          backgroundColor: cfg.bgFill || "#ffffff",
          overflow: "hidden",
        }}
      >
        {p.layer !== "above" && photoNode}
        {frameNode}
        {p.layer === "above" && photoNode}

        {cfg.texts.map((t) => {
          const val = (guest.fields[t.id] ?? (cfg.texts[0]?.id === t.id ? guest.name : "") ?? t.defaultValue ?? "").trim();
          if (!val) return null;
          const display = t.uppercase ? val.toUpperCase() : val;
          const mw = Math.round(t.maxWidth * scale);
          const fs = Math.round(t.fontSize * scale * (guest.overrides.fontScale || 1));
          const tx =
            t.align === "center"
              ? Math.round(t.x * scale - mw / 2)
              : t.align === "right"
                ? Math.round(t.x * scale - mw)
                : Math.round(t.x * scale);
          const ty = Math.round(t.y * scale - fs * 0.6);

          return (
            <div
              key={t.id}
              style={{
                position: "absolute",
                left: tx,
                top: ty,
                width: mw,
                display: "flex",
                justifyContent: t.align === "center" ? "center" : t.align === "right" ? "flex-end" : "flex-start",
                textAlign: t.align,
                fontSize: fs,
                fontWeight: t.weight || 700,
                color: t.color || "#17120E",
                lineHeight: 1.2,
              }}
            >
              {display}
            </div>
          );
        })}
      </div>
    ),
    { width: W, height: H },
  );

  const buf = Buffer.from(await imgRes.arrayBuffer());
  const saved = await saveImage(campaign.owner_id, buf);
  return { url: saved.url, buf, mime: "image/png" };
}
