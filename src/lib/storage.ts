import "server-only";
import { nanoid } from "nanoid";
import { one, run } from "./db";
import { getR2Runtime, r2GetObject, r2PutObject } from "./r2";

/**
 * Hybrid Asset Storage:
 * - When Super Admin enables Cloudflare R2 in /admin/storage, all new uploads go directly to R2
 *   (unlimited scale, zero Postgres bloat) while recording lightweight metadata in `assets`.
 * - When R2 is disabled (or as automatic fallback), stores in Postgres BYTEA.
 * - `readAsset` serves both legacy Postgres assets and R2-backed assets seamlessly!
 */

const SIGNATURES: { mime: string; ext: string; test: (b: Buffer) => boolean }[] = [
  { mime: "image/png", ext: "png", test: (b) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) },
  { mime: "image/jpeg", ext: "jpg", test: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  { mime: "image/webp", ext: "webp", test: (b) => b.subarray(0, 4).toString() === "RIFF" && b.subarray(8, 12).toString() === "WEBP" },
];

/** Detect image type from magic bytes — never trust the client-supplied MIME. SVG is rejected (XSS vector). */
export function sniffImage(buf: Buffer) {
  return SIGNATURES.find((s) => s.test(buf)) ?? null;
}

export async function saveImage(ownerId: string, buf: Buffer) {
  const kind = sniffImage(buf);
  if (!kind) throw new Error("UNSUPPORTED");
  const id = nanoid(16);
  const fileName = `${id}.${kind.ext}`;

  const r2 = await getR2Runtime();
  if (r2) {
    try {
      const fullKey = await r2PutObject(r2, fileName, buf, kind.mime);
      // Keep lightweight metadata row (0 bytes in Postgres BYTEA) so storage stats & audit remain accurate
      await run("INSERT INTO assets (id, owner_id, mime, size, data, created_at) VALUES (?,?,?,?,?,?)", [
        id, ownerId, kind.mime, buf.length, Buffer.alloc(0), Date.now(),
      ]);
      const url = r2.publicUrl ? `${r2.publicUrl}/${fullKey}` : `/api/files/${fileName}`;
      return { url, size: buf.length, storage: "r2" as const };
    } catch (e) {
      console.error("[R2 upload fallback to Postgres]:", e);
    }
  }

  await run("INSERT INTO assets (id, owner_id, mime, size, data, created_at) VALUES (?,?,?,?,?,?)", [
    id, ownerId, kind.mime, buf.length, buf, Date.now(),
  ]);
  return { url: `/api/files/${fileName}`, size: buf.length, storage: "postgres" as const };
}

export async function readAsset(name: string) {
  const id = name.replace(/\.[a-z]+$/i, "");
  if (!/^[A-Za-z0-9_-]{6,40}$/.test(id)) return null;
  const r = await one<{ mime: string; data: Buffer }>("SELECT mime, data FROM assets WHERE id = ?", [id]);
  if (r && r.data && r.data.length > 0) {
    return { buf: Buffer.from(r.data), mime: r.mime };
  }
  const r2 = await getR2Runtime();
  if (r2) {
    const obj = await r2GetObject(r2, name);
    if (obj) return obj;
  }
  return null;
}
