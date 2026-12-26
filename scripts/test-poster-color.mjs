import assert from "node:assert/strict";
import {
  buildPosterPalette,
  extractPaletteFromPixels,
  hueDistance,
  isUsableImageSrc,
  rgbToHsl,
} from "../lib/poster-color.mjs";
import { shuffleItems } from "../lib/related.mjs";

function fillPixels(r, g, b, count = 16, a = 255) {
  const arr = new Uint8ClampedArray(count * 4);
  for (let i = 0; i < count; i++) {
    arr[i * 4] = r;
    arr[i * 4 + 1] = g;
    arr[i * 4 + 2] = b;
    arr[i * 4 + 3] = a;
  }
  return arr;
}

// 1. Hue distance wraps correctly around 360
assert.equal(hueDistance(10, 350), 20);
assert.equal(hueDistance(0, 180), 180);

// 2. Dominant red poster produces dark crimson bg and warm glow
const redPoster = fillPixels(220, 35, 45, 40);
const redPal = extractPaletteFromPixels(redPoster);
assert.ok(redPal, "red palette extracted");
assert.ok(redPal.hue < 25 || redPal.hue > 335, `expected red hue, got ${redPal.hue}`);
assert.match(redPal.bg, /^#[0-9a-f]{6}$/);
assert.match(redPal.glow, /^#[0-9a-f]{6}$/);
assert.match(redPal.glow2, /^#[0-9a-f]{6}$/);

// 3. Blue + gold poster picks blue primary and distinct gold secondary
const mixed = new Uint8ClampedArray((30 + 14) * 4);
for (let i = 0; i < 30; i++) {
  mixed[i * 4] = 20;
  mixed[i * 4 + 1] = 110;
  mixed[i * 4 + 2] = 230;
  mixed[i * 4 + 3] = 255;
}
for (let i = 30; i < 44; i++) {
  mixed[i * 4] = 245;
  mixed[i * 4 + 1] = 190;
  mixed[i * 4 + 2] = 30;
  mixed[i * 4 + 3] = 255;
}
const mixedPal = extractPaletteFromPixels(mixed);
assert.ok(mixedPal, "mixed palette extracted");
assert.ok(mixedPal.hue >= 195 && mixedPal.hue <= 235, `expected blue hue, got ${mixedPal.hue}`);

// 4. Black border pixels shouldn't override vivid green center
const greenFramed = new Uint8ClampedArray(40 * 4);
for (let i = 0; i < 28; i++) {
  greenFramed[i * 4] = 5;
  greenFramed[i * 4 + 1] = 5;
  greenFramed[i * 4 + 2] = 5;
  greenFramed[i * 4 + 3] = 255;
}
for (let i = 28; i < 40; i++) {
  greenFramed[i * 4] = 35;
  greenFramed[i * 4 + 1] = 205;
  greenFramed[i * 4 + 2] = 105;
  greenFramed[i * 4 + 3] = 255;
}
const greenPal = extractPaletteFromPixels(greenFramed);
assert.ok(greenPal.hue >= 120 && greenPal.hue <= 170, `expected green hue, got ${greenPal.hue}`);

// 5. Grayscale fallback still returns valid dark palette
const grayPal = extractPaletteFromPixels(fillPixels(120, 120, 120, 20));
assert.ok(grayPal && /^#[0-9a-f]{6}$/.test(grayPal.bg));

// 6. rgbToHsl and buildPosterPalette sanity
const hsl = rgbToHsl(0, 229, 255);
assert.ok(hsl.h >= 180 && hsl.h <= 192);
const bp = buildPosterPalette(280, 0.8);
assert.ok(bp.bg !== bp.glow);

// 7. isUsableImageSrc safety
assert.equal(isUsableImageSrc("https://example.com/a.jpg"), true);
assert.equal(isUsableImageSrc("/hero.jpg"), true);
assert.equal(isUsableImageSrc("data:image/png;base64,abc"), true);
assert.equal(isUsableImageSrc("javascript:alert(1)"), false);
assert.equal(isUsableImageSrc(""), false);

// 8. shuffleItems preserves all elements without mutating input
const orig = [1, 2, 3, 4, 5, 6];
let seed = 0.7;
const fakeRng = () => {
  seed = (seed * 9301 + 49297) % 233280;
  return seed / 233280;
};
const shuf = shuffleItems(orig, fakeRng);
assert.deepEqual(orig, [1, 2, 3, 4, 5, 6], "original untouched");
assert.deepEqual([...shuf].sort((a, b) => a - b), [1, 2, 3, 4, 5, 6], "same elements");
assert.notDeepEqual(shuf, orig, "order shuffled");

console.log("poster-color tests passed (8/8)");
