/**
 * Client-side dominant brand color extractor for uploaded PNG/SVG frames.
 * Samples opaque, saturated pixels from the artwork to propose a harmonious theme palette
 * so organizers don't have to manually pick hex colors.
 */
export interface ExtractedPalette {
  primary: string;
  secondary: string;
  background: string;
  text: string;
}

function rgbToHex(r: number, g: number, b: number) {
  return (
    "#" +
    [r, g, b]
      .map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0"))
      .join("")
      .toUpperCase()
  );
}

function mixRgb(a: [number, number, number], b: [number, number, number], t: number): [number, number, number] {
  return [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t,
  ];
}

export function extractPaletteFromImage(img: HTMLImageElement): ExtractedPalette | null {
  try {
    const size = 96;
    const c = document.createElement("canvas");
    c.width = size;
    c.height = size;
    const ctx = c.getContext("2d");
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0, size, size);
    const { data } = ctx.getImageData(0, 0, size, size);

    // Quantize pixels into 24-step RGB buckets, preferring saturated non-extreme pixels
    const buckets = new Map<string, { r: number; g: number; b: number; weight: number }>();
    for (let i = 0; i < data.length; i += 4) {
      const a = data[i + 3];
      if (a < 180) continue;
      const r = data[i], g = data[i + 1], b = data[i + 2];
      const max = Math.max(r, g, b);
      const min = Math.min(r, g, b);
      const sat = max === 0 ? 0 : (max - min) / max;
      const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
      // Skip near-white and near-black neutral pixels for primary accent
      if (lum > 0.94 || lum < 0.08) continue;
      const key = `${Math.round(r / 24)},${Math.round(g / 24)},${Math.round(b / 24)}`;
      const w = 1 + sat * 4;
      const cur = buckets.get(key);
      if (cur) {
        cur.r += r * w;
        cur.g += g * w;
        cur.b += b * w;
        cur.weight += w;
      } else {
        buckets.set(key, { r: r * w, g: g * w, b: b * w, weight: w });
      }
    }

    const sorted = [...buckets.values()].sort((a, b) => b.weight - a.weight);
    if (sorted.length === 0) return null;

    const top = sorted[0];
    const pRgb: [number, number, number] = [top.r / top.weight, top.g / top.weight, top.b / top.weight];

    // Pick a secondary color distinct from primary, or derive a soft tint
    let sRgb: [number, number, number] = mixRgb(pRgb, [255, 255, 255], 0.55);
    for (let i = 1; i < Math.min(sorted.length, 10); i++) {
      const cand: [number, number, number] = [
        sorted[i].r / sorted[i].weight,
        sorted[i].g / sorted[i].weight,
        sorted[i].b / sorted[i].weight,
      ];
      const dist = Math.hypot(cand[0] - pRgb[0], cand[1] - pRgb[1], cand[2] - pRgb[2]);
      if (dist > 75) {
        sRgb = cand;
        break;
      }
    }

    const bgRgb = mixRgb(pRgb, [255, 255, 255], 0.93);
    const inkRgb = mixRgb(pRgb, [15, 15, 16], 0.86);

    return {
      primary: rgbToHex(pRgb[0], pRgb[1], pRgb[2]),
      secondary: rgbToHex(sRgb[0], sRgb[1], sRgb[2]),
      background: rgbToHex(bgRgb[0], bgRgb[1], bgRgb[2]),
      text: rgbToHex(inkRgb[0], inkRgb[1], inkRgb[2]),
    };
  } catch {
    return null;
  }
}
