"use client";
import type { PhotoSlot } from "../types";

export interface CutoutOptions {
  mode: "smart" | "exact";
  /** Color distance tolerance (12–75) for smart interior background removal. */
  tolerance?: number;
  /** Soft edge feather in pixels (0–12) for exact hole punch. */
  feather?: number;
}

function drawSlotPath(ctx: CanvasRenderingContext2D, slot: PhotoSlot) {
  const { x, y, w, h, shape } = slot;
  ctx.beginPath();
  if (shape === "circle") {
    ctx.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
  } else if (shape === "rounded") {
    ctx.roundRect(x, y, w, h, Math.min(w, h) * 0.08);
  } else {
    ctx.rect(x, y, w, h);
  }
}

function isInsideSlot(px: number, py: number, slot: PhotoSlot, pad = 0): boolean {
  const x = slot.x - pad;
  const y = slot.y - pad;
  const w = slot.w + pad * 2;
  const h = slot.h + pad * 2;
  if (px < x || py < y || px >= x + w || py >= y + h) return false;
  if (slot.shape === "circle") {
    const cx = x + w / 2;
    const cy = y + h / 2;
    const rx = Math.max(1, w / 2);
    const ry = Math.max(1, h / 2);
    const nx = (px - cx) / rx;
    const ny = (py - cy) / ry;
    return nx * nx + ny * ny <= 1;
  }
  if (slot.shape === "rounded") {
    const r = Math.min(w, h) * 0.08;
    const ix = Math.max(x + r, Math.min(px, x + w - r));
    const iy = Math.max(y + r, Math.min(py, y + h - r));
    const dx = px - ix;
    const dy = py - iy;
    return dx * dx + dy * dy <= r * r;
  }
  return true;
}

/**
 * Erases the background inside the user's selected photo slot (circle/rounded/rect)
 * and outputs a crisp transparent PNG Blob.
 *
 * - `mode: "exact"` cleanly punches out the exact selected shape (ideal for JPGs or solid placeholders).
 * - `mode: "smart"` samples the interior fill color inside the slot and flood-fills outward with
 *   anti-aliased edge feathering so overlapping decorative ribbons/borders stay intact.
 */
export async function eraseSlotBackground(
  img: HTMLImageElement,
  width: number,
  height: number,
  slot: PhotoSlot,
  opts: CutoutOptions,
): Promise<Blob> {
  const c = document.createElement("canvas");
  c.width = width;
  c.height = height;
  const ctx = c.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("Trình duyệt không hỗ trợ xử lý ảnh canvas");

  ctx.drawImage(img, 0, 0, width, height);

  if (opts.mode === "exact") {
    const feather = Math.max(0, Math.min(12, opts.feather ?? 1));
    ctx.save();
    ctx.globalCompositeOperation = "destination-out";
    if (feather > 0) ctx.filter = `blur(${feather}px)`;
    drawSlotPath(ctx, slot);
    ctx.fillStyle = "#000";
    ctx.fill();
    ctx.restore();
  } else {
    const imgData = ctx.getImageData(0, 0, width, height);
    const data = imgData.data;
    const tol = Math.max(12, Math.min(80, opts.tolerance ?? 36));
    const softBand = tol + 18;

    // Sample 5 interior points around the slot center to determine the placeholder background color
    const cx = Math.max(0, Math.min(width - 1, Math.round(slot.x + slot.w / 2)));
    const cy = Math.max(0, Math.min(height - 1, Math.round(slot.y + slot.h / 2)));
    const rx = Math.max(2, Math.round(slot.w * 0.14));
    const ry = Math.max(2, Math.round(slot.h * 0.14));
    const seeds: [number, number][] = [
      [cx, cy],
      [Math.max(0, cx - rx), cy],
      [Math.min(width - 1, cx + rx), cy],
      [cx, Math.max(0, cy - ry)],
      [cx, Math.min(height - 1, cy + ry)],
    ];

    let sr = 0, sg = 0, sb = 0, sc = 0;
    for (const [sx, sy] of seeds) {
      const idx = (sy * width + sx) * 4;
      if (data[idx + 3] > 20) {
        sr += data[idx];
        sg += data[idx + 1];
        sb += data[idx + 2];
        sc++;
      }
    }
    if (sc === 0) {
      // Already transparent in center — fall back to exact punch so the whole slot is clean
      ctx.save();
      ctx.globalCompositeOperation = "destination-out";
      drawSlotPath(ctx, slot);
      ctx.fillStyle = "#000";
      ctx.fill();
      ctx.restore();
    } else {
      const refR = sr / sc;
      const refG = sg / sc;
      const refB = sb / sc;

      const colorDist = (idx: number) => {
        const dr = data[idx] - refR;
        const dg = data[idx + 1] - refG;
        const db = data[idx + 2] - refB;
        // Weighted perceptual RGB distance
        return Math.sqrt(0.299 * dr * dr + 0.587 * dg * dg + 0.114 * db * db);
      };

      // Restrict BFS within slot + tiny 2% margin so we never leak into the outer frame artwork
      const pad = Math.max(4, Math.round(Math.min(slot.w, slot.h) * 0.02));
      const minX = Math.max(0, Math.floor(slot.x - pad));
      const minY = Math.max(0, Math.floor(slot.y - pad));
      const maxX = Math.min(width - 1, Math.ceil(slot.x + slot.w + pad));
      const maxY = Math.min(height - 1, Math.ceil(slot.y + slot.h + pad));
      const bw = maxX - minX + 1;
      const bh = maxY - minY + 1;

      const visited = new Uint8Array(bw * bh);
      const removed = new Uint8Array(bw * bh);
      const queue = new Int32Array(bw * bh);
      let head = 0;
      let tail = 0;

      const enqueue = (px: number, py: number) => {
        if (px < minX || px > maxX || py < minY || py > maxY) return;
        const li = (py - minY) * bw + (px - minX);
        if (visited[li]) return;
        if (!isInsideSlot(px, py, slot, pad)) return;
        const idx = (py * width + px) * 4;
        const dist = colorDist(idx);
        if (data[idx + 3] < 20 || dist <= tol) {
          visited[li] = 1;
          removed[li] = 1;
          queue[tail++] = li;
        }
      };

      for (const [sx, sy] of seeds) enqueue(sx, sy);

      while (head < tail) {
        const li = queue[head++];
        const lx = li % bw;
        const ly = (li - lx) / bw;
        const px = minX + lx;
        const py = minY + ly;
        enqueue(px + 1, py);
        enqueue(px - 1, py);
        enqueue(px, py + 1);
        enqueue(px, py - 1);
      }

      // Apply full transparency to removed interior & smooth alpha feather to 1px boundary
      let removedCount = 0;
      for (let ly = 0; ly < bh; ly++) {
        for (let lx = 0; lx < bw; lx++) {
          const li = ly * bw + lx;
          const idx = ((minY + ly) * width + (minX + lx)) * 4;
          if (removed[li]) {
            data[idx + 3] = 0;
            removedCount++;
          } else {
            // Check 4-neighbors: if adjacent to removed pixel and within softBand, feather alpha
            const near =
              (lx > 0 && removed[li - 1]) ||
              (lx + 1 < bw && removed[li + 1]) ||
              (ly > 0 && removed[li - bw]) ||
              (ly + 1 < bh && removed[li + bw]);
            if (near) {
              const dist = colorDist(idx);
              if (dist < softBand) {
                const factor = Math.max(0, Math.min(1, (dist - tol) / (softBand - tol)));
                data[idx + 3] = Math.round(data[idx + 3] * factor);
              }
            }
          }
        }
      }

      ctx.putImageData(imgData, 0, 0);

      // If the interior was heavily textured (e.g. a sample photo inside a JPG mockup) and flood-fill removed <15%,
      // gracefully punch out the exact selected shape so the user always gets a usable transparent hole!
      const slotArea = slot.shape === "circle" ? Math.PI * (slot.w / 2) * (slot.h / 2) : slot.w * slot.h;
      if (removedCount < slotArea * 0.15) {
        ctx.save();
        ctx.globalCompositeOperation = "destination-out";
        ctx.filter = "blur(1px)";
        drawSlotPath(ctx, slot);
        ctx.fillStyle = "#000";
        ctx.fill();
        ctx.restore();
      }
    }
  }

  return new Promise<Blob>((resolve, reject) => {
    c.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error("Không xuất được ảnh PNG trong suốt"));
    }, "image/png");
  });
}
