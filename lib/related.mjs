// Pure helpers for related anime/parts matching, franchise collapsing, and chunked video uploads

export const VIDEO_CHUNK_BYTES = 2 * 1024 * 1024; // 2 MB raw per chunk (~2.67 MB base64, safe under Vercel 4.5 MB limit)
export const MAX_CHUNKED_VIDEO_BYTES = 1024 * 1024 * 1024; // 1 GB max (R2 recommended above ~100MB for Neon free tier)
export const MAX_VIDEO_RANGE_BYTES = 2 * 1024 * 1024; // 2 MB HTTP 206 slice (safe under Vercel 4.5 MB limit)

import { parseCategories } from "./categories.mjs";

export function inferVideoMime(mimeType, nameOrUrl = "") {
  const m = String(mimeType || "").trim().toLowerCase();
  if (/^video\/[\w.+-]+$/.test(m)) return m;
  const s = String(nameOrUrl || "").toLowerCase();
  if (s.endsWith(".webm")) return "video/webm";
  if (s.endsWith(".mov")) return "video/quicktime";
  return "video/mp4";
}

function normTitle(str) {
  return String(str || "")
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, "") // Arabic diacritics & tatweel
    .replace(/[أإآ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .replace(/[^\p{L}\p{N}\s]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const PART_MARKER_RE =
  /(?:\s|^)(الجزاء|جزاء|الجزء|جزء|الموسم|موسم|الفيلم|فيلم|الحلقه|حلقه|اوفا|خاصة|خاصه|season|part|cour|movie|film|ova|ona|special|s\d+|ep\d+)(?:\s|$)/i;

export function extractFranchiseStem(title) {
  const raw = String(title || "").trim();
  if (!raw) return "";

  // First cut off subtitle after explicit separators (|, :, -, –, —, /)
  // e.g. "مغامرة جوجو العجيبة | ملحمة السباق الفولاذي" -> "مغامرة جوجو العجيبة"
  const head = raw.split(/\s*[|:–—\/]\s*|\s+-\s+|\s*\(/)[0]?.trim() || raw;
  let clean = normTitle(head);
  if (!clean) clean = normTitle(raw);
  if (!clean) return "";

  // Cut at inline part/season marker if it follows at least one real word
  const m = clean.match(PART_MARKER_RE);
  if (m && typeof m.index === "number" && m.index >= 3) {
    const before = clean.slice(0, m.index).trim();
    if (before.length >= 2) clean = before;
  }

  // Strip trailing ordinal words or digits
  const stripped = clean
    .replace(/\s+(الاول|الثاني|الثالث|الرابع|الخامس|السادس|السابع|الثامن|التاسع|العاشر|الاخير|final|first|second|third|fourth|fifth|sixth|seventh|eighth)\s*$/iu, "")
    .replace(/\s+(?:i{1,3}|iv|v|vi{0,3}|ix|x)\s*$/i, "")
    .replace(/\s+\d+\s*$/, "")
    .trim();

  return stripped || clean;
}

export function extractPartNumber(anime) {
  const text = `${anime?.title || ""} ${anime?.orig || ""}`;
  const norm = normTitle(text);

  const m = norm.match(/(?:الجزاء|جزاء|الجزء|جزء|الموسم|موسم|part|season|s)\s*(\d+)/i);
  if (m) return Number(m[1]);

  if (/(الاول|\bfirst\b|\bphantom blood\b|الدم الشبح|دم الشبح)/i.test(norm)) return 1;
  if (/(الثاني|\bsecond\b|\bbattle tendency\b|ميلاد المعركه)/i.test(norm)) return 2;
  if (/(الثالث|\bthird\b|\bstardust\b|الصليبيون)/i.test(norm)) return 3;
  if (/(الرابع|\bfourth\b|\bdiamond is unbreakable\b)/i.test(norm)) return 4;
  if (/(الخامس|\bfifth\b|\bgolden wind\b|الرياح الذهبيه)/i.test(norm)) return 5;
  if (/(السادس|\bsixth\b|\bstone ocean\b|محيط الحجر)/i.test(norm)) return 6;
  if (/(السابع|\bseventh\b|\bsteel ball run\b|السباق الفولاذي|سباق الكره الفولاذيه)/i.test(norm)) return 7;
  if (/(الثامن|\beighth\b|\bjojolion\b|جوجوليون)/i.test(norm)) return 8;
  if (/(التاسع|\bninth\b|\bjojolands\b|جوجولاندز)/i.test(norm)) return 9;

  const trail = norm.match(/\s(\d+)\s*$/);
  if (trail) return Number(trail[1]);

  // Base title without any sequel/part marker is usually Part 1
  const headNorm = normTitle(String(anime?.title || "").split(/\s*[|:–—\/]\s*|\s+-\s+|\s*\(/)[0] || "");
  if (headNorm && headNorm === extractFranchiseStem(anime?.title) && !PART_MARKER_RE.test(norm)) {
    return 1;
  }

  return Number(anime?.year || 9999);
}

export function franchiseKeyOf(anime) {
  if (!anime) return "";
  const g = normTitle(anime.seriesGroup || "");
  if (g) return "grp:" + g;
  const stem = extractFranchiseStem(anime.title);
  if (stem && stem.length >= 2) return "stem:" + stem;
  const oStem = extractFranchiseStem(anime.orig || "");
  if (oStem && oStem.length >= 2) return "orig:" + oStem;
  return "id:" + (anime.id || "");
}

function shareFranchise(a, b) {
  if (!a || !b) return false;
  const ga = normTitle(a.seriesGroup || "");
  const gb = normTitle(b.seriesGroup || "");
  if (ga && gb) return ga === gb;

  const sa = extractFranchiseStem(a.title);
  const sb = extractFranchiseStem(b.title);
  if (sa && sb) {
    if (sa === sb) return true;
    const shorter = sa.length <= sb.length ? sa : sb;
    const longer = sa.length <= sb.length ? sb : sa;
    if (shorter.length >= 5 && longer.startsWith(shorter + " ")) return true;
  }

  const oa = extractFranchiseStem(a.orig || "");
  const ob = extractFranchiseStem(b.orig || "");
  if (oa && ob) {
    if (oa === ob) return true;
    const shorter = oa.length <= ob.length ? oa : ob;
    const longer = oa.length <= ob.length ? ob : oa;
    if (shorter.length >= 5 && longer.startsWith(shorter + " ")) return true;
  }

  return false;
}

function pickLeadOrder(x, y) {
  const px = extractPartNumber(x);
  const py = extractPartNumber(y);
  if (px !== py) return px - py;
  const yx = Number(x.year || 9999);
  const yy = Number(y.year || 9999);
  if (yx !== yy) return yx - yy;
  return new Date(x.createdAt || 0) - new Date(y.createdAt || 0);
}

// Collapses sequels/parts of the same anime into a single card (choosing Part 1 / earliest)
// so only Part 1 appears on listings with `_partsCount` showing how many parts are inside.
export function groupFranchises(list = []) {
  const cleanList = list.filter(Boolean);
  if (!cleanList.length) return [];

  // Build union-find so matching via seriesGroup, Arabic stem, OR original title stem
  // cleanly merges every part of the same franchise (e.g., all 7 JoJo parts).
  const parent = cleanList.map((_, i) => i);
  const find = (i) => {
    while (parent[i] !== i) {
      parent[i] = parent[parent[i]];
      i = parent[i];
    }
    return i;
  };
  const union = (i, j) => {
    const ri = find(i);
    const rj = find(j);
    if (ri !== rj) parent[rj] = ri;
  };

  for (let i = 0; i < cleanList.length; i++) {
    for (let j = i + 1; j < cleanList.length; j++) {
      if (shareFranchise(cleanList[i], cleanList[j])) {
        union(i, j);
      }
    }
  }

  const groups = new Map();
  const order = [];
  for (let i = 0; i < cleanList.length; i++) {
    const root = find(i);
    if (!groups.has(root)) {
      groups.set(root, []);
      order.push(root);
    }
    groups.get(root).push(cleanList[i]);
  }

  const out = [];
  for (const root of order) {
    const members = groups.get(root);
    if (members.length === 1) {
      out.push({ ...members[0], _partsCount: 1 });
      continue;
    }
    const sorted = [...members].sort(pickLeadOrder);
    const lead = sorted[0];
    out.push({ ...lead, _partsCount: sorted.length });
  }
  return out;
}

export function chunkItems(list = [], size = 6) {
  const arr = Array.isArray(list) ? list : [];
  const step = Math.max(1, Math.floor(Number(size) || 6));
  const rows = [];
  for (let i = 0; i < arr.length; i += step) {
    rows.push(arr.slice(i, i + step));
  }
  return rows;
}

export function shuffleItems(list = [], rng = Math.random) {
  const arr = Array.isArray(list) ? [...list] : [];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

export function findRelatedAnime(current, allAnime = [], limit = 24) {
  if (!current) return [];
  const curGroup = normTitle(current.seriesGroup || "");
  const curStem = extractFranchiseStem(current.title);
  const curOrigStem = extractFranchiseStem(current.orig || "");
  const curFirst = curStem.split(" ")[0] || "";
  const curOrigFirst = curOrigStem.split(" ")[0] || "";

  const scored = [];
  for (const cand of allAnime) {
    if (!cand || cand.id === current.id) continue;
    let score = 0;
    let reason = "";

    const g = normTitle(cand.seriesGroup || "");
    const stem = extractFranchiseStem(cand.title);
    const origStem = extractFranchiseStem(cand.orig || "");
    const first = stem.split(" ")[0] || "";
    const origFirst = origStem.split(" ")[0] || "";

    if (curGroup && g && curGroup === g) {
      score += 100;
      reason = "part";
    } else if (shareFranchise(current, cand)) {
      score += 90;
      reason = "part";
    } else if (curStem && stem && curStem.length >= 3 && (stem.startsWith(curStem) || curStem.startsWith(stem))) {
      score += 80;
      reason = "part";
    } else if (curOrigStem && origStem && curOrigStem.length >= 3 && (origStem.startsWith(curOrigStem) || curOrigStem.startsWith(origStem))) {
      score += 75;
      reason = "part";
    } else if (curFirst.length >= 4 && first === curFirst && curStem.split(" ").length > 1 && stem.split(" ").length > 1) {
      score += 55;
      reason = "part";
    } else if (curOrigFirst.length >= 4 && origFirst === curOrigFirst && curOrigStem.split(" ").length > 1 && origStem.split(" ").length > 1) {
      score += 50;
      reason = "part";
    } else if (cand.category && current.category) {
      const curCats = new Set(parseCategories(current.category).map((c) => c.toLowerCase()));
      const shared = parseCategories(cand.category).filter((c) => curCats.has(c.toLowerCase())).length;
      if (shared > 0) {
        score += 15 * shared;
        reason = "similar";
      }
    }

    if (score > 0) {
      scored.push({ anime: cand, score, reason });
    }
  }

  scored.sort(
    (a, b) =>
      b.score - a.score ||
      extractPartNumber(a.anime) - extractPartNumber(b.anime) ||
      (a.anime.year || 0) - (b.anime.year || 0)
  );
  return scored.slice(0, limit).map(({ anime, reason }) => ({ ...anime, _relation: reason }));
}
