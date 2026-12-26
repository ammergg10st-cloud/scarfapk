// Pure helpers for related anime/parts matching, franchise collapsing, and chunked video uploads

export const VIDEO_CHUNK_BYTES = 1024 * 1024; // 1 MB raw per chunk (~1.33 MB base64)
export const MAX_CHUNKED_VIDEO_BYTES = 60 * 1024 * 1024; // 60 MB fallback without Cloudflare R2
export const MAX_VIDEO_RANGE_BYTES = 2 * 1024 * 1024; // 2 MB HTTP 206 slice (safe under Vercel 4.5 MB limit)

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
    .replace(/[\u064B-\u065F\u0670]/g, "") // Arabic diacritics
    .replace(/[^\p{L}\p{N}\s]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function extractFranchiseStem(title) {
  const clean = normTitle(title);
  if (!clean) return "";
  // Strip common sequel/part/season markers from the end
  const stripped = clean
    .replace(/\s+(الجزء|جزء|الموسم|موسم|الفيلم|فيلم|الحلقة|حلقة|الثاني|الثالث|الرابع|الخامس|السادس|الأول|الاول|season|part|cour|movie|ova|special|s|ep)\s*\d*\s*$/iu, "")
    .replace(/\s+\d+\s*$/, "")
    .trim();
  return stripped || clean;
}

export function extractPartNumber(anime) {
  const text = `${anime?.title || ""} ${anime?.orig || ""}`;
  const m = text.match(/(?:الجزء|جزء|الموسم|موسم|part|season|s)\s*(\d+)/i);
  if (m) return Number(m[1]);
  if (/(الأول|الاول|\bfirst\b)/i.test(text)) return 1;
  if (/(الثاني|\bsecond\b)/i.test(text)) return 2;
  if (/(الثالث|\bthird\b)/i.test(text)) return 3;
  if (/(الرابع|\bfourth\b)/i.test(text)) return 4;
  if (/(الخامس|\bfifth\b)/i.test(text)) return 5;
  if (/(السادس|\bsixth\b)/i.test(text)) return 6;
  const trail = String(anime?.title || "").trim().match(/(\d+)\s*$/);
  if (trail) return Number(trail[1]);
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

// Collapses sequels/parts of the same anime into a single card (choosing Part 1 / earliest)
// so only Part 1 appears on listings with `partsCount` showing how many parts are inside.
export function groupFranchises(list = []) {
  const groups = new Map();
  const order = [];

  for (const a of list) {
    if (!a) continue;
    const key = franchiseKeyOf(a);
    if (!groups.has(key)) {
      groups.set(key, []);
      order.push(key);
    }
    groups.get(key).push(a);
  }

  const out = [];
  for (const key of order) {
    const members = groups.get(key);
    if (members.length === 1) {
      out.push({ ...members[0], _partsCount: 1 });
      continue;
    }
    const sorted = [...members].sort((x, y) => {
      const px = extractPartNumber(x);
      const py = extractPartNumber(y);
      if (px !== py) return px - py;
      const yx = Number(x.year || 9999);
      const yy = Number(y.year || 9999);
      if (yx !== yy) return yx - yy;
      return new Date(x.createdAt || 0) - new Date(y.createdAt || 0);
    });
    const lead = sorted[0];
    out.push({ ...lead, _partsCount: sorted.length });
  }
  return out;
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

export function findRelatedAnime(current, allAnime = [], limit = 12) {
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
    } else if (curStem && stem && (curStem === stem || (curStem.length >= 3 && (stem.startsWith(curStem) || curStem.startsWith(stem))))) {
      score += 80;
      reason = "part";
    } else if (curOrigStem && origStem && (curOrigStem === origStem || (curOrigStem.length >= 3 && (origStem.startsWith(curOrigStem) || curOrigStem.startsWith(origStem))))) {
      score += 75;
      reason = "part";
    } else if (curFirst.length >= 3 && first === curFirst) {
      score += 55;
      reason = "part";
    } else if (curOrigFirst.length >= 3 && origFirst === curOrigFirst) {
      score += 50;
      reason = "part";
    } else if (cand.category && current.category && cand.category === current.category) {
      score += 15;
      reason = "similar";
    }

    if (score > 0) {
      scored.push({ anime: cand, score, reason });
    }
  }

  scored.sort((a, b) => b.score - a.score || extractPartNumber(a.anime) - extractPartNumber(b.anime) || (a.anime.year || 0) - (b.anime.year || 0));
  return scored.slice(0, limit).map(({ anime, reason }) => ({ ...anime, _relation: reason }));
}
