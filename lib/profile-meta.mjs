// Rich Profile Customization Helpers (22 name effects, fonts, avatar glows, banner FX, accent color, top characters, mood, favorite anime/track/quote, pinned work) + XP/Level Engine

export const MOOD_OPTIONS = [
  { key: "", label: "بدون مزاج", icon: "⊘", color: "#64748b" },
  { key: "watching", label: "أتابع أنمي", icon: "📺", color: "#00e5ff" },
  { key: "music", label: "أسمع موسيقى", icon: "🎧", color: "#1ed760" },
  { key: "creating", label: "أصمّم عمل جديد", icon: "🎨", color: "#ff2e93" },
  { key: "gaming", label: "ألعاب", icon: "🎮", color: "#a855f7" },
  { key: "collab", label: "متاح للتعاون", icon: "🤝", color: "#facc15" },
  { key: "busy", label: "مشغول حاليًا", icon: "🌙", color: "#fb923c" },
];

export const NAME_EFFECTS = [
  { key: "default", label: "افتراضي", cls: "" },
  { key: "cyan", label: "⚡ نيون سماوي", cls: "ne-cyan" },
  { key: "fire", label: "🔥 لهب قرمزي", cls: "ne-fire" },
  { key: "gold", label: "👑 ذهبي ملكي", cls: "ne-gold" },
  { key: "violet", label: "💜 بنفسجي جوستار", cls: "ne-violet" },
  { key: "rainbow", label: "🌈 رينبو متحرك", cls: "ne-rainbow" },
  { key: "gojo", label: "♾️ لا نهائي غوجو", cls: "ne-gojo" },
  { key: "toji", label: "⛓️ ظل توجي", cls: "ne-toji" },
  { key: "blood", label: "🩸 قمر دموي", cls: "ne-blood" },
  { key: "sakura", label: "🌸 ساكورا وردي", cls: "ne-sakura" },
  { key: "emerald", label: "🌿 زمردي مشع", cls: "ne-emerald" },
  { key: "ice", label: "❄️ جليد قطبي", cls: "ne-ice" },
  { key: "sunset", label: "🌅 غروب استوائي", cls: "ne-sunset" },
  { key: "galaxy", label: "🌌 مجرة كونية", cls: "ne-galaxy" },
  { key: "toxic", label: "☣️ ليموني نيون", cls: "ne-toxic" },
  { key: "synthwave", label: "🕹 سينث ويف", cls: "ne-synthwave" },
  { key: "diamond", label: "💎 ماسي فضي", cls: "ne-diamond" },
  { key: "rose", label: "🌹 روز جولد", cls: "ne-rose" },
  { key: "ocean", label: "🌊 أعماق المحيط", cls: "ne-ocean" },
  { key: "lava", label: "🌋 حمم بركانية", cls: "ne-lava" },
  { key: "aurora", label: "✨ شفق أورورا", cls: "ne-aurora" },
  { key: "jojo", label: "⭐ ستار بلاتينوم", cls: "ne-jojo" },
];

export const NAME_FONTS = [
  { key: "default", label: "عادي", cls: "" },
  { key: "wide", label: "عريض فخم", cls: "nf-wide" },
  { key: "serif", label: "سينمائي", cls: "nf-serif" },
  { key: "mono", label: "رقمي", cls: "nf-mono" },
  { key: "italic", label: "مائل أنيق", cls: "nf-italic" },
  { key: "heavy", label: "عريض جدًا", cls: "nf-heavy" },
];

export const AVATAR_GLOWS = [
  { key: "none", label: "بدون هالة", cls: "" },
  { key: "pulse_cyan", label: "💙 نبض سماوي", cls: "ag-pulse-cyan" },
  { key: "pulse_pink", label: "💗 نبض وردي", cls: "ag-pulse-pink" },
  { key: "pulse_gold", label: "💛 نبض ذهبي", cls: "ag-pulse-gold" },
  { key: "pulse_violet", label: "💜 نبض بنفسجي", cls: "ag-pulse-violet" },
  { key: "spin_neon", label: "🌀 حلقة نيون", cls: "ag-spin-neon" },
  { key: "spin_fire", label: "🔥 حلقة نارية", cls: "ag-spin-fire" },
  { key: "spin_rainbow", label: "🌈 حلقة رينبو", cls: "ag-spin-rainbow" },
];

export const BANNER_FX = [
  { key: "none", label: "بدون حركة" },
  { key: "vignette", label: "🎬 تعتيم سينمائي" },
  { key: "sparkles", label: "✨ نجوم متلألئة" },
  { key: "aurora", label: "🌌 شفق أورورا" },
  { key: "rain", label: "🌧️ مطر أنمي" },
  { key: "sakura", label: "🌸 بتلات ساكورا" },
  { key: "embers", label: "🔥 شرارات نار" },
  { key: "neon_pulse", label: "⚡ نبض نيون" },
  { key: "scanlines", label: "📺 خطوط ريترو" },
];

export const ACCENT_PRESETS = [
  "#00e5ff",
  "#ff2e93",
  "#ffc83d",
  "#a855f7",
  "#38bdf8",
  "#1ed760",
  "#ef4444",
  "#fb923c",
  "#f472b6",
  "#818cf8",
  "#a3e635",
  "#e2e8f0",
];

const VALID_MOODS = new Set(MOOD_OPTIONS.map((m) => m.key));
const VALID_NAME_FX = new Set(NAME_EFFECTS.map((n) => n.key));
const VALID_FONTS = new Set(NAME_FONTS.map((f) => f.key));
const VALID_GLOWS = new Set(AVATAR_GLOWS.map((g) => g.key));
const VALID_BFX = new Set(BANNER_FX.map((b) => b.key));
const HEX_RE = /^#[0-9a-fA-F]{6}$/;

export function cleanTopChars(raw) {
  const s = typeof raw === "string" ? raw : Array.isArray(raw) ? raw.join(",") : "";
  return s
    .split(/[,،]+/)
    .map((x) => x.trim().slice(0, 28))
    .filter(Boolean)
    .slice(0, 3)
    .join("، ");
}

export function parseTopCharsList(raw) {
  return cleanTopChars(raw)
    .split("،")
    .map((x) => x.trim())
    .filter(Boolean)
    .slice(0, 3);
}

export function parseProfileMeta(raw) {
  let obj = {};
  if (raw && typeof raw === "object") obj = raw;
  else if (typeof raw === "string" && raw.trim()) {
    try {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object") obj = parsed;
    } catch {}
  }
  const mood = VALID_MOODS.has(obj.mood) ? obj.mood : "";
  const nameEffect = VALID_NAME_FX.has(obj.nameEffect) ? obj.nameEffect : "default";
  const nameFont = VALID_FONTS.has(obj.nameFont) ? obj.nameFont : "default";
  const avatarGlow = VALID_GLOWS.has(obj.avatarGlow) ? obj.avatarGlow : "none";
  const bannerFx = VALID_BFX.has(obj.bannerFx) ? obj.bannerFx : "none";
  const accentColor = typeof obj.accentColor === "string" && HEX_RE.test(obj.accentColor.trim()) ? obj.accentColor.trim() : "";

  return {
    mood,
    nameEffect,
    nameFont,
    avatarGlow,
    bannerFx,
    accentColor,
    topChars: cleanTopChars(obj.topChars),
    favAnimeId: typeof obj.favAnimeId === "string" ? obj.favAnimeId.trim().slice(0, 60) : "",
    favQuote: typeof obj.favQuote === "string" ? obj.favQuote.trim().slice(0, 180) : "",
    favTrackId: typeof obj.favTrackId === "string" ? obj.favTrackId.trim().slice(0, 60) : "",
    pinnedWorkId: typeof obj.pinnedWorkId === "string" ? obj.pinnedWorkId.trim().slice(0, 60) : "",
  };
}

export function sanitizeProfileMeta(input) {
  return JSON.stringify(parseProfileMeta(input));
}

export function moodInfo(key) {
  if (!key) return null;
  return MOOD_OPTIONS.find((m) => m.key === key && m.key) || null;
}

export function nameEffectClass(key) {
  return NAME_EFFECTS.find((n) => n.key === key)?.cls || "";
}

export function nameFontClass(key) {
  return NAME_FONTS.find((f) => f.key === key)?.cls || "";
}

export function avatarGlowClass(key) {
  return AVATAR_GLOWS.find((g) => g.key === key)?.cls || "";
}

export function nameClasses(meta) {
  return [nameEffectClass(meta?.nameEffect), nameFontClass(meta?.nameFont)].filter(Boolean).join(" ");
}

const LEVEL_TITLES = [
  { min: 1, label: "🌱 مبتدئ", color: "#94a3b8" },
  { min: 2, label: "⚔️ جينين", color: "#4ade80" },
  { min: 4, label: "🔥 تشونين", color: "#00e5ff" },
  { min: 6, label: "⚡ جونين", color: "#a855f7" },
  { min: 9, label: "🗡️ هاشيرا", color: "#ff2e93" },
  { min: 12, label: "👑 يونكو", color: "#ffc83d" },
  { min: 16, label: "💎 ملك الظلال", color: "#38bdf8" },
  { min: 20, label: "🌌 أسطورة Scarf", color: "#facc15" },
];

export function computeLevel({
  worksCount = 0,
  likesCount = 0,
  commentsCount = 0,
  favsCount = 0,
  quizPts = 0,
  ownedDecos = 0,
  createdAt = null,
} = {}) {
  const ageDays = createdAt ? Math.max(0, Math.floor((Date.now() - new Date(createdAt).getTime()) / 86400e3)) : 0;
  const xp = Math.max(
    0,
    worksCount * 80 +
      likesCount * 20 +
      commentsCount * 15 +
      favsCount * 10 +
      Math.floor(quizPts / 10) +
      ownedDecos * 50 +
      Math.min(ageDays, 180) * 2
  );

  // Smooth curve: each level needs 150 + (lvl - 1) * 90 XP
  let level = 1;
  let remaining = xp;
  let needed = 150;
  while (remaining >= needed && level < 50) {
    remaining -= needed;
    level++;
    needed = 150 + (level - 1) * 90;
  }
  const pct = Math.min(100, Math.round((remaining / Math.max(1, needed)) * 100));
  let title = LEVEL_TITLES[0];
  for (const t of LEVEL_TITLES) {
    if (level >= t.min) title = t;
  }

  return { level, xp, currentXp: remaining, nextXp: needed, pct, title: title.label, color: title.color };
}
