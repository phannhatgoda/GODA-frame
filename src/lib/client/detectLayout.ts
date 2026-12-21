"use client";
import type { LayoutAnalysisResult, DetectedPhotoSlot, DetectedTextField } from "@/app/api/ai/analyze-layout/route";

/**
 * Real pixel-level Computer Vision layout detector (runs 100% in browser on <canvas>).
 * Accurately locates:
 * 1. Transparent cutout holes in PNGs (circle / rounded / rect).
 * 2. Opaque uniform placeholder shapes in JPGs/PNGs (e.g. white/grey avatar circles or boxes).
 * 3. Horizontal empty input boxes / pill slots (e.g. "Họ và tên", "Chức danh / Đơn vị")
 *    and automatically picks high-contrast text color (#FFFFFF on dark boxes, #17120E on light boxes).
 */

interface Component {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  area: number;
  touchesEdge: boolean;
  avgR: number;
  avgG: number;
  avgB: number;
  avgLum: number;
}

function luma(r: number, g: number, b: number) {
  return 0.299 * r + 0.587 * g + 0.114 * b;
}

/** Connected-component labeling on a binary mask (4-connected BFS). */
function findComponents(
  mask: Uint8Array,
  rgba: Uint8ClampedArray,
  W: number,
  H: number,
  colorSplitTol?: number,
): Component[] {
  const visited = new Uint8Array(W * H);
  const queue = new Int32Array(W * H);
  const comps: Component[] = [];

  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const start = y * W + x;
      if (!mask[start] || visited[start]) continue;

      let head = 0;
      let tail = 0;
      queue[tail++] = start;
      visited[start] = 1;

      const s4 = start * 4;
      const sr = rgba[s4];
      const sg = rgba[s4 + 1];
      const sb = rgba[s4 + 2];

      let minX = x;
      let maxX = x;
      let minY = y;
      let maxY = y;
      let area = 0;
      let touchesEdge = false;
      let sumR = 0;
      let sumG = 0;
      let sumB = 0;

      while (head < tail) {
        const idx = queue[head++];
        const cx = idx % W;
        const cy = (idx - cx) / W;
        area++;
        if (cx < minX) minX = cx;
        if (cx > maxX) maxX = cx;
        if (cy < minY) minY = cy;
        if (cy > maxY) maxY = cy;
        if (cx === 0 || cy === 0 || cx === W - 1 || cy === H - 1) touchesEdge = true;

        const p4 = idx * 4;
        sumR += rgba[p4];
        sumG += rgba[p4 + 1];
        sumB += rgba[p4 + 2];

        const neighbors = [
          cx > 0 ? idx - 1 : -1,
          cx < W - 1 ? idx + 1 : -1,
          cy > 0 ? idx - W : -1,
          cy < H - 1 ? idx + W : -1,
        ];
        for (let k = 0; k < 4; k++) {
          const n = neighbors[k];
          if (n < 0 || visited[n] || !mask[n]) continue;
          if (colorSplitTol !== undefined) {
            const n4 = n * 4;
            const dr = Math.abs(rgba[n4] - sr);
            const dg = Math.abs(rgba[n4 + 1] - sg);
            const db = Math.abs(rgba[n4 + 2] - sb);
            if (dr + dg + db > colorSplitTol) continue;
          }
          visited[n] = 1;
          queue[tail++] = n;
        }
      }

      if (area >= 24) {
        const avgR = sumR / area;
        const avgG = sumG / area;
        const avgB = sumB / area;
        comps.push({
          minX,
          minY,
          maxX,
          maxY,
          area,
          touchesEdge,
          avgR,
          avgG,
          avgB,
          avgLum: luma(avgR, avgG, avgB),
        });
      }
    }
  }
  return comps;
}

/** Compute gradient magnitude at each pixel (Sobel-like 1px diff). */
function computeGradient(rgba: Uint8ClampedArray, W: number, H: number): Float32Array {
  const grad = new Float32Array(W * H);
  for (let y = 1; y < H - 1; y++) {
    for (let x = 1; x < W - 1; x++) {
      const idx = y * W + x;
      const l = (idx - 1) * 4;
      const r = (idx + 1) * 4;
      const u = (idx - W) * 4;
      const d = (idx + W) * 4;
      const dx = Math.abs(rgba[r] - rgba[l]) + Math.abs(rgba[r + 1] - rgba[l + 1]) + Math.abs(rgba[r + 2] - rgba[l + 2]);
      const dy = Math.abs(rgba[d] - rgba[u]) + Math.abs(rgba[d + 1] - rgba[u + 1]) + Math.abs(rgba[d + 2] - rgba[u + 2]);
      grad[idx] = (dx + dy) / 6;
    }
  }
  return grad;
}

/** Measure average edge contrast just outside a component's bounding perimeter. */
function borderContrast(c: Component, rgba: Uint8ClampedArray, W: number, H: number): number {
  const pad = 3;
  const x0 = Math.max(0, c.minX - pad);
  const x1 = Math.min(W - 1, c.maxX + pad);
  const y0 = Math.max(0, c.minY - pad);
  const y1 = Math.min(H - 1, c.maxY + pad);
  let sum = 0;
  let cnt = 0;
  const sample = (x: number, y: number) => {
    const p = (y * W + x) * 4;
    sum += Math.abs(rgba[p] - c.avgR) + Math.abs(rgba[p + 1] - c.avgG) + Math.abs(rgba[p + 2] - c.avgB);
    cnt++;
  };
  for (let x = x0; x <= x1; x += 2) {
    sample(x, y0);
    sample(x, y1);
  }
  for (let y = y0; y <= y1; y += 2) {
    sample(x0, y);
    sample(x1, y);
  }
  return cnt ? sum / (cnt * 3) : 0;
}

function classifyShape(bw: number, bh: number, fillRatio: number): "circle" | "rounded" | "rect" {
  const aspect = bw / Math.max(1, bh);
  if (aspect >= 0.84 && aspect <= 1.18 && fillRatio >= 0.64 && fillRatio <= 0.86) return "circle";
  if (fillRatio >= 0.93) return "rect";
  return "rounded";
}

function sampleRegionLum(rgba: Uint8ClampedArray, W: number, H: number, x0: number, y0: number, x1: number, y1: number): number {
  const ax = Math.max(0, Math.min(W - 1, Math.round(x0)));
  const bx = Math.max(0, Math.min(W - 1, Math.round(x1)));
  const ay = Math.max(0, Math.min(H - 1, Math.round(y0)));
  const by = Math.max(0, Math.min(H - 1, Math.round(y1)));
  let sum = 0;
  let cnt = 0;
  for (let y = ay; y <= by; y += 2) {
    for (let x = ax; x <= bx; x += 2) {
      const p = (y * W + x) * 4;
      sum += luma(rgba[p], rgba[p + 1], rgba[p + 2]);
      cnt++;
    }
  }
  return cnt ? sum / cnt : 128;
}

/**
 * Detects photo placeholder slot and empty text input boxes directly from image pixels.
 */
export function detectLayoutFromImage(
  img: HTMLImageElement,
  origW: number,
  origH: number,
  type: "avatar" | "invitation",
): LayoutAnalysisResult {
  const MAX = 260;
  const scale = Math.min(1, MAX / Math.max(img.naturalWidth || origW, img.naturalHeight || origH));
  const W = Math.max(40, Math.round((img.naturalWidth || origW) * scale));
  const H = Math.max(40, Math.round((img.naturalHeight || origH) * scale));

  const cv = document.createElement("canvas");
  cv.width = W;
  cv.height = H;
  const ctx = cv.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(img, 0, 0, W, H);
  let rgba: Uint8ClampedArray;
  try {
    rgba = ctx.getImageData(0, 0, W, H).data;
  } catch {
    return { photo: null, texts: [], summary: "" };
  }
  const totalArea = W * H;
  const sx = origW / W;
  const sy = origH / H;

  let photo: DetectedPhotoSlot | null = null;
  let photoBoxSmall: { x0: number; y0: number; x1: number; y1: number } | null = null;

  // 1. Check transparent hole first (PNG frames with pre-cut hole)
  const alphaMask = new Uint8Array(W * H);
  let transparentCount = 0;
  for (let i = 0; i < W * H; i++) {
    if (rgba[i * 4 + 3] < 40) {
      alphaMask[i] = 1;
      transparentCount++;
    }
  }
  if (transparentCount > totalArea * 0.025) {
    const tComps = findComponents(alphaMask, rgba, W, H).filter(
      (c) => !c.touchesEdge && c.area >= totalArea * 0.025 && c.area <= totalArea * 0.8,
    );
    tComps.sort((a, b) => b.area - a.area);
    const best = tComps[0];
    if (best) {
      const bw = best.maxX - best.minX + 1;
      const bh = best.maxY - best.minY + 1;
      const fillRatio = best.area / (bw * bh);
      photo = {
        enabled: true,
        x: Math.round(best.minX * sx),
        y: Math.round(best.minY * sy),
        w: Math.round(bw * sx),
        h: Math.round(bh * sy),
        shape: classifyShape(bw, bh, fillRatio),
        needsCutout: false,
      };
      photoBoxSmall = { x0: best.minX, y0: best.minY, x1: best.maxX, y1: best.maxY };
    }
  }

  // Compute gradient map once for opaque placeholder & text box detection
  const grad = computeGradient(rgba, W, H);

  // 2. If no transparent hole found, detect opaque uniform placeholder (e.g. white/light circle or box in JPG/PNG)
  if (!photo) {
    const flatMask = new Uint8Array(W * H);
    for (let i = 0; i < W * H; i++) {
      if (grad[i] < 10 && rgba[i * 4 + 3] > 200) flatMask[i] = 1;
    }
    const flatComps = findComponents(flatMask, rgba, W, H, 32);

    let bestScore = -1;
    let bestComp: Component | null = null;

    for (const c of flatComps) {
      if (c.touchesEdge) continue;
      const bw = c.maxX - c.minX + 1;
      const bh = c.maxY - c.minY + 1;
      const areaFrac = c.area / totalArea;
      if (areaFrac < 0.022 || areaFrac > 0.62) continue;
      const aspect = bw / Math.max(1, bh);
      if (aspect < 0.62 || aspect > 1.6) continue;
      const fillRatio = c.area / (bw * bh);
      if (fillRatio < 0.6) continue;

      const contrast = borderContrast(c, rgba, W, H);
      // Prefer near-square / circular shapes, high border contrast, and bright/neutral placeholder fills
      const shapeBonus =
        aspect >= 0.84 && aspect <= 1.18 && fillRatio >= 0.66 && fillRatio <= 0.85
          ? 2.2 // strong circle bonus!
          : aspect >= 0.8 && aspect <= 1.25
            ? 1.4
            : 1.0;
      const sat = Math.max(c.avgR, c.avgG, c.avgB) - Math.min(c.avgR, c.avgG, c.avgB);
      const neutralBonus = sat < 28 && c.avgLum > 195 ? 1.8 : sat < 35 ? 1.2 : 1.0;
      const score = areaFrac * 100 * shapeBonus * neutralBonus * (1 + contrast / 50);

      if (score > bestScore) {
        bestScore = score;
        bestComp = c;
      }
    }

    if (bestComp) {
      const bw = bestComp.maxX - bestComp.minX + 1;
      const bh = bestComp.maxY - bestComp.minY + 1;
      const fillRatio = bestComp.area / (bw * bh);
      const shape = classifyShape(bw, bh, fillRatio);
      // For circle, snap width & height to square centered on component
      let px = bestComp.minX * sx;
      let py = bestComp.minY * sy;
      let pw = bw * sx;
      let ph = bh * sy;
      if (shape === "circle") {
        const side = Math.round((pw + ph) / 2);
        px = Math.round(px + (pw - side) / 2);
        py = Math.round(py + (ph - side) / 2);
        pw = side;
        ph = side;
      }
      photo = {
        enabled: true,
        x: Math.max(0, Math.round(px)),
        y: Math.max(0, Math.round(py)),
        w: Math.round(pw),
        h: Math.round(ph),
        shape,
        needsCutout: true,
      };
      photoBoxSmall = { x0: bestComp.minX, y0: bestComp.minY, x1: bestComp.maxX, y1: bestComp.maxY };
    }
  }

  // 3. Detect horizontal empty text input boxes (pill / rounded rectangles with low internal texture & distinct border)
  const texts: DetectedTextField[] = [];
  if (type === "invitation" || photoBoxSmall) {
    const boxMask = new Uint8Array(W * H);
    for (let i = 0; i < W * H; i++) {
      if (grad[i] < 13 && rgba[i * 4 + 3] > 200) boxMask[i] = 1;
    }
    const boxComps = findComponents(boxMask, rgba, W, H, 45);

    interface BoxCandidate {
      c: Component;
      bw: number;
      bh: number;
      score: number;
    }
    const candidates: BoxCandidate[] = [];

    for (const c of boxComps) {
      if (c.touchesEdge) continue;
      const bw = c.maxX - c.minX + 1;
      const bh = c.maxY - c.minY + 1;
      const wFrac = bw / W;
      const hFrac = bh / H;
      if (wFrac < 0.22 || wFrac > 0.88) continue;
      if (hFrac < 0.032 || hFrac > 0.145) continue;
      const aspect = bw / Math.max(1, bh);
      if (aspect < 2.4) continue;
      const fillRatio = c.area / (bw * bh);
      if (fillRatio < 0.62) continue;

      // Skip if heavily overlapping the detected photo slot
      if (photoBoxSmall) {
        const ix0 = Math.max(c.minX, photoBoxSmall.x0);
        const iy0 = Math.max(c.minY, photoBoxSmall.y0);
        const ix1 = Math.min(c.maxX, photoBoxSmall.x1);
        const iy1 = Math.min(c.maxY, photoBoxSmall.y1);
        if (ix1 > ix0 && iy1 > iy0) {
          const inter = (ix1 - ix0) * (iy1 - iy0);
          if (inter / (bw * bh) > 0.25) continue;
        }
      }

      const contrast = borderContrast(c, rgba, W, H);
      if (contrast < 10) continue;

      // Prefer boxes in upper/middle 15%..80% of the card and aligned with photo slot if photo is on the left/right
      const cyFrac = (c.minY + bh / 2) / H;
      if (cyFrac < 0.12 || cyFrac > 0.85) continue;
      let alignBonus = 1;
      if (photoBoxSmall) {
        const pCy = (photoBoxSmall.y0 + photoBoxSmall.y1) / 2;
        if (Math.abs(c.minY + bh / 2 - pCy) < H * 0.22) alignBonus = 1.6;
      }
      candidates.push({ c, bw, bh, score: wFrac * contrast * fillRatio * alignBonus });
    }

    // Deduplicate vertically overlapping candidates and keep top 2-3 sorted top-to-bottom
    candidates.sort((a, b) => b.score - a.score);
    const picked: BoxCandidate[] = [];
    for (const cand of candidates) {
      const cy = cand.c.minY + cand.bh / 2;
      if (picked.some((p) => Math.abs(p.c.minY + p.bh / 2 - cy) < H * 0.045)) continue;
      picked.push(cand);
      if (picked.length >= 2) break;
    }
    picked.sort((a, b) => a.c.minY - b.c.minY);

    picked.forEach((p, idx) => {
      const boxW = Math.round(p.bw * sx);
      const boxH = Math.round(p.bh * sy);
      const centerX = Math.round((p.c.minX + p.bw / 2) * sx);
      const centerY = Math.round((p.c.minY + p.bh / 2) * sy);
      const darkBg = p.c.avgLum < 140;
      texts.push({
        label: idx === 0 ? "Họ và tên" : "Chức danh / Đơn vị",
        placeholder: idx === 0 ? "Nguyễn Minh Anh" : "Trưởng phòng Truyền thông",
        x: centerX,
        y: centerY,
        maxWidth: Math.round(boxW * 0.86),
        fontSize: Math.max(18, Math.min(84, Math.round(boxH * (idx === 0 ? 0.44 : 0.38)))),
        align: "center",
        color: darkBg ? "#FFFFFF" : "#17120E",
        weight: idx === 0 ? 700 : 500,
        font: "be-vietnam",
      });
    });
  }

  // 4. Smart fallback for invitation text if no explicit input boxes were found
  if (type === "invitation" && texts.length === 0) {
    if (photoBoxSmall && (photoBoxSmall.x0 + photoBoxSmall.x1) / (2 * W) < 0.38) {
      // Photo is on the LEFT → place Name & Role to the RIGHT of the photo!
      const pCy = Math.round(((photoBoxSmall.y0 + photoBoxSmall.y1) / 2) * sy);
      const rx0 = photoBoxSmall.x1 + Math.round(W * 0.04);
      const rx1 = Math.round(W * 0.92);
      const cx = Math.round(((rx0 + rx1) / 2) * sx);
      const maxW = Math.round((rx1 - rx0) * sx);
      const lum = sampleRegionLum(rgba, W, H, rx0, photoBoxSmall.y0, rx1, photoBoxSmall.y1);
      const textColor = lum < 140 ? "#FFFFFF" : "#17120E";
      const subColor = lum < 140 ? "#E2E8F0" : "#4A4A46";
      texts.push(
        {
          label: "Họ và tên",
          placeholder: "Nguyễn Minh Anh",
          x: cx,
          y: Math.round(pCy - origH * 0.03),
          maxWidth: maxW,
          fontSize: Math.round(origW * 0.044),
          align: "center",
          color: textColor,
          weight: 700,
          font: "be-vietnam",
        },
        {
          label: "Chức danh / Đơn vị",
          placeholder: "Trưởng phòng Truyền thông",
          x: cx,
          y: Math.round(pCy + origH * 0.04),
          maxWidth: maxW,
          fontSize: Math.round(origW * 0.028),
          align: "center",
          color: subColor,
          weight: 500,
          font: "be-vietnam",
        },
      );
    } else {
      // 4b. Blank-Band Scanner: scan row-by-row ink density inside the inner card area
      // to find the largest open horizontal blank band between printed text lines!
      const xStart = Math.round(W * 0.16);
      const xEnd = Math.round(W * 0.84);
      const innerW = Math.max(1, xEnd - xStart);

      // Estimate dominant card background color from interior corners
      const bgSamples: [number, number][] = [
        [Math.round(W * 0.2), Math.round(H * 0.12)],
        [Math.round(W * 0.8), Math.round(H * 0.12)],
        [Math.round(W * 0.2), Math.round(H * 0.88)],
        [Math.round(W * 0.8), Math.round(H * 0.88)],
        [Math.round(W * 0.5), Math.round(H * 0.5)],
      ];
      let bgR = 0, bgG = 0, bgB = 0;
      for (const [bx, by] of bgSamples) {
        const p = (by * W + bx) * 4;
        bgR += rgba[p]; bgG += rgba[p + 1]; bgB += rgba[p + 2];
      }
      bgR /= bgSamples.length; bgG /= bgSamples.length; bgB /= bgSamples.length;

      const yMin = Math.round(H * 0.12);
      const yMax = Math.round(H * 0.88);
      const isBlankRow = new Uint8Array(H);
      let firstInkY = yMin;
      let lastInkY = yMax;
      let sawInk = false;

      for (let y = yMin; y <= yMax; y++) {
        // Treat rows inside the detected photo slot as occupied
        if (photoBoxSmall && y >= photoBoxSmall.y0 - 3 && y <= photoBoxSmall.y1 + 3) {
          isBlankRow[y] = 0;
          continue;
        }
        let inkPx = 0;
        for (let x = xStart; x < xEnd; x++) {
          const idx = y * W + x;
          const p = idx * 4;
          const colorDiff = Math.abs(rgba[p] - bgR) + Math.abs(rgba[p + 1] - bgG) + Math.abs(rgba[p + 2] - bgB);
          if (grad[idx] >= 12 || colorDiff > 42) inkPx++;
        }
        if (inkPx / innerW < 0.015) {
          isBlankRow[y] = 1;
        } else {
          if (!sawInk) { firstInkY = y; sawInk = true; }
          lastInkY = y;
        }
      }

      // Find the tallest contiguous blank band bounded inside [firstInkY..lastInkY]
      let bestStart = -1;
      let bestEnd = -1;
      let curStart = -1;
      const scanTop = Math.max(yMin, firstInkY);
      const scanBot = Math.min(yMax, lastInkY);
      for (let y = scanTop; y <= scanBot; y++) {
        if (isBlankRow[y]) {
          if (curStart === -1) curStart = y;
        } else if (curStart !== -1) {
          if (y - 1 - curStart > bestEnd - bestStart) {
            bestStart = curStart;
            bestEnd = y - 1;
          }
          curStart = -1;
        }
      }
      if (curStart !== -1 && scanBot - curStart > bestEnd - bestStart) {
        bestStart = curStart;
        bestEnd = scanBot;
      }

      const bandH = bestStart >= 0 ? bestEnd - bestStart + 1 : 0;
      if (bandH >= Math.round(H * 0.075)) {
        const bandTopOrig = bestStart * sy;
        const bandHOrig = bandH * sy;
        const lum = sampleRegionLum(rgba, W, H, xStart, bestStart, xEnd, bestEnd);
        const textColor = lum < 140 ? "#FFFFFF" : "#17120E";
        const subColor = lum < 140 ? "#E2E8F0" : "#57534E";
        const maxW = Math.round(origW * 0.72);
        const cx = Math.round(origW * 0.5);

        if (bandH >= Math.round(H * 0.14)) {
          // Tall blank band → room for both Name + Role cleanly without overlapping printed copy
          texts.push(
            {
              label: "Họ và tên",
              placeholder: "Nguyễn Minh Anh",
              x: cx,
              y: Math.round(bandTopOrig + bandHOrig * 0.42),
              maxWidth: maxW,
              fontSize: Math.max(24, Math.min(72, Math.round(origW * 0.052))),
              align: "center",
              color: textColor,
              weight: 700,
              font: "playfair",
            },
            {
              label: "Chức danh / Đơn vị",
              placeholder: "Trưởng phòng Truyền thông",
              x: cx,
              y: Math.round(bandTopOrig + bandHOrig * 0.68),
              maxWidth: maxW,
              fontSize: Math.max(18, Math.min(40, Math.round(origW * 0.028))),
              align: "center",
              color: subColor,
              weight: 500,
              font: "be-vietnam",
            },
          );
        } else {
          // Medium blank band → single Name field centered inside the gap
          texts.push({
            label: "Họ và tên",
            placeholder: "Nguyễn Minh Anh",
            x: cx,
            y: Math.round(bandTopOrig + bandHOrig * 0.5),
            maxWidth: maxW,
            fontSize: Math.max(22, Math.min(64, Math.round(bandHOrig * 0.42))),
            align: "center",
            color: textColor,
            weight: 700,
            font: "playfair",
          });
        }

        // If this is a text-only invitation with no photo placeholder, explicitly disable the photo slot!
        if (!photo) {
          photo = {
            enabled: false,
            x: Math.round(origW * 0.3),
            y: Math.round(origH * 0.25),
            w: Math.round(origW * 0.4),
            h: Math.round(origW * 0.4),
            shape: "circle",
            needsCutout: false,
          };
        }
      }
    }
  }

  const foundPhoto = Boolean(photo && photo.enabled);
  const foundBoxes = texts.length;
  const summary = foundPhoto
    ? foundBoxes > 0
      ? `Đã tự quét ảnh thiết kế: đặt đúng vùng ảnh ${photo!.shape === "circle" ? "tròn" : "vuông"} và ${foundBoxes} ô nhập thông tin.`
      : `Đã tự quét ảnh thiết kế và đặt đúng vùng ảnh ${photo!.shape === "circle" ? "tròn" : "vuông"}.`
    : foundBoxes > 0
      ? `Thiệp chỉ có chữ (không có ô ảnh) — đã tắt vùng ảnh và đặt ${foundBoxes} trường thông tin vào đúng khoảng trống trên thiệp.`
      : "Chưa thấy ô ảnh trống rõ ràng trên ảnh — bạn có thể kéo khung đến đúng vị trí mong muốn.";

  return { photo, texts, summary };
}
