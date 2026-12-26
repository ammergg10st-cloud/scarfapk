// Shared anime & manga categories list (Arabic + English labels)

export const CATEGORIES = [
  "أكشن",
  "مغامرات",
  "كوميديا",
  "رومانسي",
  "دراما",
  "فانتازيا",
  "فانتازيا مظلمة",
  "رعب",
  "غموض",
  "نفسي",
  "إثارة وتشويق",
  "خارق للطبيعة",
  "خيال علمي",
  "رياضي",
  "حياة يومية",
  "إيسيكاي",
  "ميكا",
  "مأساوي",
  "ساخر",
  "هاريم",
  "هاريم عكسي",
  "مريح للأعصاب",
  "فنون قتالية",
  "ألعاب",
  "تحقيقات",
  "جريمة",
  "طبخ",
  "سفر عبر الزمن",
  "مصاصو دماء",
  "شياطين",
  "ساموراي",
  "نينجا",
  "فضاء",
  "أساطير",
  "خيال",
  "مدرسي",
];

export const CATEGORY_LABELS = {
  "أكشن": "أكشن (Action)",
  "مغامرات": "مغامرات (Adventure)",
  "كوميديا": "كوميديا (Comedy)",
  "رومانسي": "رومانسي (Romance)",
  "دراما": "دراما (Drama)",
  "فانتازيا": "فانتازيا (Fantasy)",
  "فانتازيا مظلمة": "فانتازيا مظلمة (Dark Fantasy)",
  "رعب": "رعب (Horror)",
  "غموض": "غموض (Mystery)",
  "نفسي": "نفسي (Psychological)",
  "إثارة وتشويق": "إثارة وتشويق (Thriller)",
  "خارق للطبيعة": "خارق للطبيعة (Supernatural)",
  "خيال علمي": "خيال علمي (Sci-Fi)",
  "رياضي": "رياضي (Sports)",
  "حياة يومية": "حياة يومية (Slice of Life)",
  "إيسيكاي": "إيسيكاي (Isekai)",
  "ميكا": "ميكا (Mecha)",
  "مأساوي": "مأساوي (Tragedy)",
  "ساخر": "ساخر (Parody)",
  "هاريم": "هاريم (Harem)",
  "هاريم عكسي": "هاريم عكسي (Reverse Harem)",
  "مريح للأعصاب": "مريح للأعصاب (Iyashikei)",
  "فنون قتالية": "فنون قتالية (Martial Arts)",
  "ألعاب": "ألعاب (Game)",
  "تحقيقات": "تحقيقات (Detective)",
  "جريمة": "جريمة (Crime)",
  "طبخ": "طبخ (Cooking)",
  "سفر عبر الزمن": "سفر عبر الزمن (Time Travel)",
  "مصاصو دماء": "مصاصو دماء (Vampire)",
  "شياطين": "شياطين (Demons)",
  "ساموراي": "ساموراي (Samurai)",
  "نينجا": "نينجا (Ninja)",
  "فضاء": "فضاء (Space)",
  "أساطير": "أساطير (Mythology)",
  "خيال": "خيال (Fantasy)",
  "مدرسي": "مدرسي (School)",
};

export function parseCategories(raw) {
  if (Array.isArray(raw)) {
    const out = [];
    const seen = new Set();
    for (const item of raw) {
      for (const part of parseCategories(item)) {
        const k = part.toLowerCase();
        if (!seen.has(k)) {
          seen.add(k);
          out.push(part);
        }
      }
    }
    return out;
  }
  const s = String(raw || "").trim();
  if (!s) return [];
  const out = [];
  const seen = new Set();
  for (const part of s.split(/[,،|\/]+/)) {
    const clean = part.replace(/\s+/g, " ").trim().slice(0, 40);
    if (!clean) continue;
    const k = clean.toLowerCase();
    if (!seen.has(k)) {
      seen.add(k);
      out.push(clean);
    }
  }
  return out;
}

export function formatCategories(list) {
  return parseCategories(list).join(", ").slice(0, 400);
}

export function normalizeCategoryInput(raw, fallback = "أكشن") {
  const formatted = formatCategories(raw);
  return formatted || fallback;
}

export function hasCategory(raw, target) {
  const needle = String(target || "").trim().toLowerCase();
  if (!needle) return true;
  return parseCategories(raw).some((c) => c.toLowerCase() === needle);
}
