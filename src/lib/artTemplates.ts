import "server-only";

export type ArtMotif = "trophy" | "floral" | "fireworks" | "tech" | "laurel" | "ribbon";
export type ArtVariant = "luxury" | "festive" | "modern";

export interface VectorArtParams {
  width: number;
  height: number;
  slotShape: "circle" | "rounded" | "rect";
  motif: ArtMotif;
  variant: ArtVariant;
  bg1: string;
  bg2: string;
  primary: string;
  accent: string;
}

function trophySvg(x: number, y: number, flip = false) {
  const tr = flip ? `translate(${x},${y}) scale(-1,1)` : `translate(${x},${y})`;
  return `
  <g transform="${tr}">
    <!-- Soft golden halo behind trophy -->
    <circle cx="0" cy="-20" r="88" fill="url(#accentGlow)" opacity="0.32"/>
    <!-- Cup handles -->
    <path d="M-42,-58 C-76,-58 -80,-10 -42,4" fill="none" stroke="url(#metal)" stroke-width="9" stroke-linecap="round"/>
    <path d="M42,-58 C76,-58 80,-10 42,4" fill="none" stroke="url(#metal)" stroke-width="9" stroke-linecap="round"/>
    <!-- Cup body -->
    <path d="M-44,-72 L44,-72 L34,6 C28,34 14,48 0,52 C-14,48 -28,34 -34,6 Z" fill="url(#metal)" stroke="#FFF6CC" stroke-width="2"/>
    <!-- Highlight sheen -->
    <path d="M-26,-62 L-12,-62 L-18,10 C-22,22 -26,18 -28,4 Z" fill="#FFFFFF" opacity="0.38"/>
    <!-- Star emblem on cup -->
    <polygon points="0,-44 6,-28 22,-28 9,-18 14,-2 0,-12 -14,-2 -9,-18 -22,-28 -6,-28" fill="#FFF8DC" opacity="0.92"/>
    <!-- Stem & pedestal -->
    <rect x="-10" y="50" width="20" height="34" rx="4" fill="url(#metalDark)"/>
    <path d="M-36,84 L36,84 L46,108 L-46,108 Z" fill="url(#metal)" stroke="#FFF4B8" stroke-width="1.5"/>
    <rect x="-54" y="108" width="108" height="20" rx="6" fill="url(#metalDark)"/>
    <rect x="-28" y="92" width="56" height="8" rx="3" fill="#FFF7D1" opacity="0.65"/>
  </g>`;
}

function floralSvg(x: number, y: number, flip = false) {
  const tr = flip ? `translate(${x},${y}) scale(-1,1)` : `translate(${x},${y})`;
  return `
  <g transform="${tr}">
    <path d="M0,130 C-56,76 -76,-18 -28,-116 C12,-42 26,44 0,130Z" fill="url(#metalDark)" opacity="0.88"/>
    <path d="M-14,44 C-88,12 -106,-62 -64,-150 C-24,-84 -4,-10 -14,44Z" fill="url(#metal)" opacity="0.82"/>
    <path d="M22,174 C-44,148 -98,94 -82,26 C-26,68 12,116 22,174Z" fill="url(#metal)" opacity="0.78"/>
    <g transform="translate(-18,-30)">
      <ellipse cx="0" cy="-34" rx="18" ry="34" fill="url(#metal)"/>
      <ellipse cx="0" cy="-34" rx="18" ry="34" fill="url(#metal)" transform="rotate(72)"/>
      <ellipse cx="0" cy="-34" rx="18" ry="34" fill="url(#metal)" transform="rotate(144)"/>
      <ellipse cx="0" cy="-34" rx="18" ry="34" fill="url(#metal)" transform="rotate(216)"/>
      <ellipse cx="0" cy="-34" rx="18" ry="34" fill="url(#metal)" transform="rotate(288)"/>
      <circle r="13" fill="#FFF8DC"/><circle r="6" fill="#B45309"/>
    </g>
    <g transform="translate(28,84) scale(0.72)">
      <ellipse cx="0" cy="-32" rx="16" ry="32" fill="url(#metal)"/>
      <ellipse cx="0" cy="-32" rx="16" ry="32" fill="url(#metal)" transform="rotate(72)"/>
      <ellipse cx="0" cy="-32" rx="16" ry="32" fill="url(#metal)" transform="rotate(144)"/>
      <ellipse cx="0" cy="-32" rx="16" ry="32" fill="url(#metal)" transform="rotate(216)"/>
      <ellipse cx="0" cy="-32" rx="16" ry="32" fill="url(#metal)" transform="rotate(288)"/>
      <circle r="11" fill="#FFF8DC"/><circle r="5" fill="#B45309"/>
    </g>
  </g>`;
}

function fireworksSvg(W: number) {
  const burst = (cx: number, cy: number, s: number) => `
    <g transform="translate(${cx},${cy}) scale(${s})" stroke="url(#metal)" stroke-linecap="round">
      ${[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330]
        .map((a) => `<line x1="0" y1="-64" x2="0" y2="-24" stroke-width="3.2" transform="rotate(${a})"/>`)
        .join("")}
      <circle r="8" fill="#FFF6C4"/>
    </g>`;
  return `<g opacity="0.72">${burst(135, 160, 1.05)}${burst(W - 135, 165, 0.92)}${burst(115, 720, 0.65)}${burst(W - 115, 710, 0.65)}</g>`;
}

function laurelSvg(x: number, y: number, flip = false) {
  const tr = flip ? `translate(${x},${y}) scale(-1,1)` : `translate(${x},${y})`;
  const leaves = Array.from({ length: 7 }, (_, i) => {
    const a = -65 + i * 22;
    const rad = (a * Math.PI) / 180;
    const lx = Math.cos(rad) * 34 - 20;
    const ly = Math.sin(rad) * 140;
    return `<ellipse cx="${lx.toFixed(1)}" cy="${ly.toFixed(1)}" rx="24" ry="11" fill="url(#metal)" transform="rotate(${a - 35} ${lx.toFixed(1)} ${ly.toFixed(1)})"/>`;
  }).join("");
  return `<g transform="${tr}" opacity="0.9">${leaves}</g>`;
}

function techHudSvg(W: number, H: number) {
  const lines: string[] = [];
  for (let i = 100; i < W; i += 100) lines.push(`<line x1="${i}" y1="0" x2="${i}" y2="${H}"/>`);
  for (let j = 100; j < H; j += 100) lines.push(`<line x1="0" y1="${j}" x2="${W}" y2="${j}"/>`);
  return `
    <g stroke="url(#metal)" stroke-opacity="0.14" stroke-width="1.2">${lines.join("")}</g>
    <path d="M36,165 L36,36 L175,36 M${W - 175},36 L${W - 36},36 L${W - 36},165 M36,${H - 165} L36,${H - 36} L175,${H - 36} M${W - 175},${H - 36} L${W - 36},${H - 36} L${W - 36},${H - 165}" fill="none" stroke="url(#metal)" stroke-width="5"/>`;
}

/**
 * Generates a crisp, watermark-free, modern corporate graphic design SVG data URL
 * with metallic gradients, lighting, prompt-specific motifs (trophies, golden flowers,
 * fireworks, tech HUD, laurel), and a clean transparent photo window.
 */
export function buildStudioVectorArt(p: VectorArtParams): string {
  const { width: W, height: H, slotShape, motif, variant, bg1, bg2, primary, accent } = p;
  const isInvite = H > W;

  const slot = isInvite
    ? { x: 330, y: 340, w: 420, h: 420 }
    : { x: 184, y: 132, w: 712, h: 712 };

  const holeShape =
    slotShape === "circle"
      ? `<circle cx="${slot.x + slot.w / 2}" cy="${slot.y + slot.h / 2}" r="${slot.w / 2}" fill="black"/>`
      : slotShape === "rounded"
        ? `<rect x="${slot.x}" y="${slot.y}" width="${slot.w}" height="${slot.h}" rx="${Math.round(slot.w * 0.08)}" fill="black"/>`
        : `<rect x="${slot.x}" y="${slot.y}" width="${slot.w}" height="${slot.h}" fill="black"/>`;

  const rimShape =
    slotShape === "circle"
      ? `<circle cx="${slot.x + slot.w / 2}" cy="${slot.y + slot.h / 2}" r="${slot.w / 2 + 6}" fill="none" stroke="url(#metal)" stroke-width="11"/>
         <circle cx="${slot.x + slot.w / 2}" cy="${slot.y + slot.h / 2}" r="${slot.w / 2 + 22}" fill="none" stroke="${accent}" stroke-width="2" stroke-dasharray="10 8" opacity="0.65"/>`
      : slotShape === "rounded"
        ? `<rect x="${slot.x - 5}" y="${slot.y - 5}" width="${slot.w + 10}" height="${slot.h + 10}" rx="${Math.round(slot.w * 0.08) + 4}" fill="none" stroke="url(#metal)" stroke-width="10"/>`
        : `<rect x="${slot.x - 5}" y="${slot.y - 5}" width="${slot.w + 10}" height="${slot.h + 10}" fill="none" stroke="url(#metal)" stroke-width="10"/>`;

  const sideY = isInvite ? 560 : 540;
  let motifLayer = "";
  if (motif === "trophy") {
    motifLayer = trophySvg(112, sideY, false) + trophySvg(W - 112, sideY, true);
  } else if (motif === "floral") {
    motifLayer = floralSvg(130, sideY + 30, false) + floralSvg(W - 130, sideY + 30, true);
  } else if (motif === "fireworks") {
    motifLayer = fireworksSvg(W);
  } else if (motif === "tech") {
    motifLayer = techHudSvg(W, H);
  } else if (motif === "laurel") {
    motifLayer = laurelSvg(118, sideY, false) + laurelSvg(W - 118, sideY, true);
  } else {
    motifLayer = fireworksSvg(W) + laurelSvg(115, sideY + 60, false) + laurelSvg(W - 115, sideY + 60, true);
  }

  // Distinct visual framing per variant so the 3 options genuinely look different!
  const variantDecor =
    variant === "luxury"
      ? `<rect x="28" y="28" width="${W - 56}" height="${H - 56}" rx="34" fill="none" stroke="url(#metal)" stroke-width="3.5" opacity="0.9"/>
         <rect x="44" y="44" width="${W - 88}" height="${H - 88}" rx="26" fill="none" stroke="${accent}" stroke-width="1.2" opacity="0.45"/>`
      : variant === "festive"
        ? `<path d="M0,${H - 220} Q${W / 2},${H - 270} ${W},${H - 220} L${W},${H} L0,${H} Z" fill="${primary}" opacity="0.32"/>
           <rect x="34" y="34" width="${W - 68}" height="${H - 68}" rx="40" fill="none" stroke="url(#metal)" stroke-width="2.5" stroke-dasharray="16 8" opacity="0.75"/>`
        : `<rect x="0" y="0" width="${W}" height="18" fill="url(#metal)"/>
           <path d="M36,130 L36,36 L130,36 M${W - 130},36 L${W - 36},36 L${W - 36},130 M36,${H - 130} L36,${H - 36} L130,${H - 36} M${W - 130},${H - 36} L${W - 36},${H - 36} L${W - 36},${H - 130}" fill="none" stroke="url(#metal)" stroke-width="5"/>`;

  const bottomBanner = isInvite
    ? `<rect x="110" y="810" width="${W - 220}" height="210" rx="26" fill="${bg2}" fill-opacity="0.72" stroke="url(#metal)" stroke-width="2"/>`
    : `<path d="M98,${H - 216} Q${W / 2},${H - 244} ${W - 98},${H - 216} L${W - 114},${H - 56} Q${W / 2},${H - 34} 114,${H - 56} Z" fill="${bg2}" fill-opacity="0.92" stroke="url(#metal)" stroke-width="3"/>`;

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
  <defs>
    <radialGradient id="bgGrad" cx="50%" cy="35%" r="72%">
      <stop offset="0%" stop-color="${bg1}"/>
      <stop offset="65%" stop-color="${bg2}"/>
      <stop offset="100%" stop-color="${bg2}"/>
    </radialGradient>
    <linearGradient id="metal" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#FFF5C4"/>
      <stop offset="45%" stop-color="${accent}"/>
      <stop offset="100%" stop-color="${primary}"/>
    </linearGradient>
    <linearGradient id="metalDark" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${accent}"/>
      <stop offset="100%" stop-color="${primary}"/>
    </linearGradient>
    <radialGradient id="accentGlow" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="${accent}"/>
      <stop offset="100%" stop-color="${accent}" stop-opacity="0"/>
    </radialGradient>
    <mask id="slotMask">
      <rect width="${W}" height="${H}" fill="white"/>
      ${holeShape}
    </mask>
  </defs>
  <g mask="url(#slotMask)">
    <rect width="${W}" height="${H}" fill="url(#bgGrad)"/>
    <circle cx="${W * 0.15}" cy="${H * 0.14}" r="220" fill="url(#accentGlow)" opacity="0.24"/>
    <circle cx="${W * 0.85}" cy="${H * 0.18}" r="240" fill="url(#accentGlow)" opacity="0.22"/>
    ${variantDecor}
    ${motifLayer}
  </g>
  ${rimShape}
  ${bottomBanner}
</svg>`;

  return `data:image/svg+xml;base64,${Buffer.from(svg, "utf8").toString("base64")}`;
}
