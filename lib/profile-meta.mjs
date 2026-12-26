// Rich Profile Customization Helpers (mood, favorite anime, quote, pinned anthem, name effect, pinned work) + XP/Level Engine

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
];

const VALID_MOODS = new Set(MOOD_OPTIONS.map((m) => m.key));
const VALID_NAME_FX = new Set(NAME_EFFECTS.map((n) => n.key));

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
  return {
    mood,
    nameEffect,
    favAnimeId: typeof obj.favAnimeId === "string" ? obj.favAnimeId.trim().slice(0, 60) : "",
    favQuote: typeof obj.favQuote === "string" ? obj.favQuote.trim().slice(0, 180) : "",
    favTrackId: typeof obj.favTrackId === "string" ? obj.favTrackId.trim().slice(0, 60) : "",
    pinnedWorkId: typeof obj.pinnedWorkId === "string" ? obj.pinnedWorkId.trim().slice(0, 60) : "",
  };
}

export function sanitizeProfileMeta(input) {
  const m = parseProfileMeta(input);
  return JSON.stringify(m);
}

export function moodInfo(key) {
  if (!key) return null;
  return MOOD_OPTIONS.find((m) => m.key === key && m.key) || null;
}

export function nameEffectClass(key) {
  return NAME_EFFECTS.find((n) => n.key === key)?.cls || "";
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
