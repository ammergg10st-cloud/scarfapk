/**
 * Pure color palette extraction helpers for dynamic poster-tinted backgrounds.
 * Zero DOM dependencies so it can be unit-tested directly in Node.
 */

export function clamp(v, min = 0, max = 1) {
  return v < min ? min : v > max ? max : v;
}

export function rgbToHsl(r, g, b) {
  const rn = clamp(r / 255);
  const gn = clamp(g / 255);
  const bn = clamp(b / 255);
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;
  const l = (max + min) / 2;

  if (d === 0) return { h: 0, s: 0, l };

  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === rn) h = ((gn - bn) / d + (gn < bn ? 6 : 0)) / 6;
  else if (max === gn) h = ((bn - rn) / d + 2) / 6;
  else h = ((rn - gn) / d + 4) / 6;

  return { h: h * 360, s, l };
}

export function hslToRgb(h, s, l) {
  const hn = (((h % 360) + 360) % 360) / 360;
  const sn = clamp(s);
  const ln = clamp(l);

  if (sn === 0) {
    const v = Math.round(ln * 255);
    return { r: v, g: v, b: v };
  }

  const q = ln < 0.5 ? ln * (1 + sn) : ln + sn - ln * sn;
  const p = 2 * ln - q;
  const hue2rgb = (t) => {
    let tt = t;
    if (tt < 0) tt += 1;
    if (tt > 1) tt -= 1;
    if (tt < 1 / 6) return p + (q - p) * 6 * tt;
    if (tt < 1 / 2) return q;
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
    return p;
  };

  return {
    r: Math.round(hue2rgb(hn + 1 / 3) * 255),
    g: Math.round(hue2rgb(hn) * 255),
    b: Math.round(hue2rgb(hn - 1 / 3) * 255),
  };
}

export function hslToHex(h, s, l) {
  const { r, g, b } = hslToRgb(h, s, l);
  const hex = (n) => clamp(n, 0, 255).toString(16).padStart(2, "0");
  return `#${hex(r)}${hex(g)}${hex(b)}`;
}

export function hueDistance(a, b) {
  const d = Math.abs((((a - b) % 360) + 360) % 360);
  return d > 180 ? 360 - d : d;
}

export function isUsableImageSrc(src) {
  if (!src || typeof src !== "string") return false;
  const s = src.trim();
  if (!s) return false;
  return (
    s.startsWith("data:image/") ||
    s.startsWith("/") ||
    /^https?:\/\//i.test(s)
  );
}

/**
 * Build a cohesive dark-UI-friendly palette from primary & secondary hues.
 */
export function buildPosterPalette(primaryH, primaryS, secondaryH = null, secondaryS = null) {
  const pH = ((primaryH % 360) + 360) % 360;
  const mono = primaryS < 0.1;
  const baseSat = mono ? 0.14 : clamp(primaryS, 0.42, 0.78);
  const sH =
    secondaryH !== null && hueDistance(pH, secondaryH) >= 28
      ? ((secondaryH % 360) + 360) % 360
      : (pH + 46) % 360;
  const sSat = mono ? 0.18 : clamp(secondaryS ?? primaryS, 0.45, 0.85);

  return {
    bg: hslToHex(pH, clamp(baseSat * 0.88, 0.12, 0.68), 0.085),
    card: hslToHex(pH, clamp(baseSat * 0.72, 0.10, 0.56), 0.145),
    line: hslToHex(pH, clamp(baseSat * 0.76, 0.14, 0.60), 0.28),
    glow: hslToHex(pH, clamp(baseSat * 1.15, 0.25, 0.92), 0.54),
    glow2: hslToHex(sH, clamp(sSat * 1.12, 0.25, 0.90), 0.52),
    hue: Math.round(pH),
  };
}

/**
 * Extract a vibrant, readable theme palette from RGBA canvas pixel data.
 * Uses 24 hue buckets weighted by saturation & balanced brightness so
 * pure black/white borders never hijack the background color.
 */
export function extractPaletteFromPixels(rgba) {
  if (!rgba || rgba.length < 4) return null;

  const BUCKETS = 24;
  const weights = new Float64Array(BUCKETS);
  const sumH_x = new Float64Array(BUCKETS);
  const sumH_y = new Float64Array(BUCKETS);
  const sumS = new Float64Array(BUCKETS);
  let fallbackR = 0;
  let fallbackG = 0;
  let fallbackB = 0;
  let fallbackN = 0;

  for (let i = 0; i + 3 < rgba.length; i += 4) {
    const a = rgba[i + 3];
    if (a < 140) continue;

    const r = rgba[i];
    const g = rgba[i + 1];
    const b = rgba[i + 2];
    const { h, s, l } = rgbToHsl(r, g, b);

    fallbackR += r;
    fallbackG += g;
    fallbackB += b;
    fallbackN++;

    // Skip near-black, near-white, and almost completely desaturated pixels for hue voting
    if (l < 0.09 || l > 0.93 || s < 0.14) continue;

    // Peak weight for vivid mid-tone pixels
    const lumWeight = 1 - Math.abs(l - 0.5) * 1.35;
    const w = (0.35 + s * 2.1) * clamp(lumWeight, 0.2, 1) * (a / 255);
    const idx = Math.floor(h / (360 / BUCKETS)) % BUCKETS;
    const rad = (h * Math.PI) / 180;

    weights[idx] += w;
    sumH_x[idx] += Math.cos(rad) * w;
    sumH_y[idx] += Math.sin(rad) * w;
    sumS[idx] += s * w;
  }

  let bestIdx = -1;
  let bestW = 0;
  for (let i = 0; i < BUCKETS; i++) {
    if (weights[i] > bestW) {
      bestW = weights[i];
      bestIdx = i;
    }
  }

  if (bestIdx === -1 || bestW <= 0) {
    if (!fallbackN) return null;
    const avg = rgbToHsl(fallbackR / fallbackN, fallbackG / fallbackN, fallbackB / fallbackN);
    return buildPosterPalette(avg.h, avg.s);
  }

  const hueOf = (idx) => {
    const deg = (Math.atan2(sumH_y[idx], sumH_x[idx]) * 180) / Math.PI;
    return deg < 0 ? deg + 360 : deg;
  };

  const pH = hueOf(bestIdx);
  const pS = sumS[bestIdx] / bestW;

  // Pick a distinct secondary accent hue from the remaining buckets
  let secIdx = -1;
  let secW = 0;
  for (let i = 0; i < BUCKETS; i++) {
    if (i === bestIdx || weights[i] <= 0) continue;
    const h = hueOf(i);
    if (hueDistance(pH, h) < 34) continue;
    if (weights[i] > secW) {
      secW = weights[i];
      secIdx = i;
    }
  }

  if (secIdx >= 0 && secW >= bestW * 0.14) {
    return buildPosterPalette(pH, pS, hueOf(secIdx), sumS[secIdx] / secW);
  }

  return buildPosterPalette(pH, pS);
}
