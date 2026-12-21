import { apiUser, handle, HttpError } from "@/lib/api";
import { rateLimit } from "@/lib/ratelimit";
import { normalizePhotoUrl } from "@/lib/guests";

const PRIVATE_HOST = /^(localhost|127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|0\.0\.0\.0|\[::1\])/i;

/**
 * Authenticated image proxy for browser batch rendering (avoids CORS taint when drawing
 * Google Drive or external portrait photos onto HTML5 <canvas>).
 */
export const GET = handle(async (req: Request) => {
  const user = await apiUser();
  rateLimit(req, `proxy-img:${user.id}`, 180, 60_000);
  const raw = new URL(req.url).searchParams.get("url") || "";
  const normalized = normalizePhotoUrl(raw);
  if (!/^https:\/\//i.test(normalized)) throw new HttpError(400, "Chỉ hỗ trợ đường dẫn ảnh HTTPS");

  let parsed: URL;
  try {
    parsed = new URL(normalized);
  } catch {
    throw new HttpError(400, "URL ảnh không hợp lệ");
  }
  if (PRIVATE_HOST.test(parsed.hostname)) throw new HttpError(403, "Không được truy cập địa chỉ nội bộ");

  const res = await fetch(parsed.toString(), {
    redirect: "follow",
    headers: { "User-Agent": "Mozilla/5.0 (compatible; GODA-Frame/2.0)" },
    signal: AbortSignal.timeout(12_000),
  });
  if (!res.ok) throw new HttpError(404, "Không tải được ảnh từ đường dẫn này (kiểm tra quyền chia sẻ công khai)");
  const mime = res.headers.get("content-type")?.split(";")[0] || "";
  if (!mime.startsWith("image/")) {
    throw new HttpError(415, "Đường dẫn không trả về ảnh trực tiếp (nếu là Google Drive, hãy bật 'Bất kỳ ai có liên kết đều xem được')");
  }
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length > 6 * 1024 * 1024) throw new HttpError(413, "Ảnh vượt quá 6MB");

  return new Response(new Uint8Array(buf), {
    headers: {
      "Content-Type": mime,
      "Cache-Control": "private, max-age=3600",
      "Access-Control-Allow-Origin": "*",
    },
  });
});
