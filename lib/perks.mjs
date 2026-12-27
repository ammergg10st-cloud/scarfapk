import { effectiveRole, ROLES } from "./roles.mjs";

const FREE_FRAMES = [
  "default",
  "gold",
  "cyan",
  "fire",
  "violet",
  "emerald",
  "sakura",
  "sunset",
  "ice",
  "rainbow",
];
const DECO_TIER_1 = ["deco_sakura", "deco_star", "deco_splash"];
const DECO_TIER_2 = ["deco_violet", "deco_ember", "deco_fangs", "deco_frost"];
const DECO_TIER_3 = ["deco_relic", "deco_amethyst", "deco_jade", "deco_devil", "deco_cosmic"];
const DECO_TIER_4 = ["deco_knight", "deco_royal", "deco_katana", "deco_solar", "deco_runes"];

export const OWNER_ONLY_DECO_KEYS = [];
export const UNIQUE_DECO_KEYS = ["jjk_toji"];

export const PAID_DECO_KEYS = [
  "jojo_jotaro",
  "jojo_dio",
  "jojo_kira",
  "jojo_giorno",
  "jojo_bruno",
  "jojo_kc",
  "jojo_jonathan",
  "jojo_joseph",
  "jojo_joseph_egypt",
  "jojo_kars",
  "jojo_johnny",
  "jojo_wou",
  "jjk_maki",
  "jjk_toji",
  "jjk_gojo",
  "jjk_yuji",
  "bleach_ichigo",
  "bleach_yoruichi",
  "bleach_urahara",
  "bleach_kenpachi",
  "bleach_rukia",
  "aot_erwin",
  "aot_armin",
  "aot_levi",
  "aot_mikasa",
  "aot_eren",
];

export function framesForTier(tier = 0) {
  const out = [...FREE_FRAMES];
  if (tier >= 1) out.push(...DECO_TIER_1);
  if (tier >= 2) out.push(...DECO_TIER_2);
  if (tier >= 3) out.push(...DECO_TIER_3);
  if (tier >= 4) out.push(...DECO_TIER_4);
  return out;
}

export function activePaidKeys(rows = [], now = new Date()) {
  const ts = now instanceof Date ? now.getTime() : Number(now) || Date.now();
  const out = [];
  for (const r of rows || []) {
    if (!r || !r.frameKey) continue;
    if (!PAID_DECO_KEYS.includes(r.frameKey)) continue;
    if (!r.expiresAt || new Date(r.expiresAt).getTime() > ts) {
      if (!out.includes(r.frameKey)) out.push(r.frameKey);
    }
  }
  return out;
}

export function isFrameAllowed(frameKey, user, tier = 0, ownedPaidKeys = [], envValue = process.env.ADMIN_EMAIL || "") {
  if (!frameKey) return false;
  if (effectiveRole(user, envValue) === ROLES.ADMIN) return true;
  if (OWNER_ONLY_DECO_KEYS.includes(frameKey)) return false;
  if (PAID_DECO_KEYS.includes(frameKey)) {
    return (ownedPaidKeys || []).includes(frameKey);
  }
  return framesForTier(tier).includes(frameKey);
}
const ALL_THEMES = [
  "default",
  "neon",
  "gold",
  "ocean",
  "crimson",
  "aurora",
  "sakura",
  "sunset",
  "matrix",
  "arctic",
  "obsidian",
  "synthwave",
  "lavender",
  "coffee",
  "cobalt",
  "toxic",
  "rose",
  "bloodmoon",
  "spotify",
  "dracula",
];
const ALL_SOCIALS = ["youtube", "discord", "instagram", "tiktok"];

// Every user can customize their profile fields (banner, frame, bio, all 4 social links, theme).
// Higher ranks & Premium tiers keep custom title badges and larger character limits.
export function profilePerks(user, tier = 0, envValue = process.env.ADMIN_EMAIL || "") {
  const role = effectiveRole(user, envValue);
  // Super Admin gets ALL 16 paid JoJo/JJK frames FREE automatically!
  const frames = role === ROLES.ADMIN
    ? [...framesForTier(4), ...PAID_DECO_KEYS]
    : framesForTier(tier);

  if (role === ROLES.ADMIN) {
    return {
      role,
      rankLabel: "أدمن رئيسي",
      canBanner: true,
      canCustomTitle: true,
      statusMax: 120,
      frames,
      themes: ALL_THEMES,
      socialKeys: ALL_SOCIALS,
      bioMax: 300,
    };
  }
  if (role === ROLES.MINI_ADMIN) {
    return {
      role,
      rankLabel: "أدمن مساعد",
      canBanner: true,
      canCustomTitle: true,
      statusMax: 90,
      frames,
      themes: ALL_THEMES,
      socialKeys: ALL_SOCIALS,
      bioMax: 240,
    };
  }
  if (role === ROLES.VIDEO_UPLOADER) {
    return {
      role,
      rankLabel: "رافع حلقات",
      canBanner: true,
      canCustomTitle: false,
      statusMax: 70,
      frames,
      themes: ALL_THEMES,
      socialKeys: ALL_SOCIALS,
      bioMax: 200,
    };
  }
  if (role === ROLES.MANGA_UPLOADER) {
    return {
      role,
      rankLabel: "رافع مانجا",
      canBanner: true,
      canCustomTitle: false,
      statusMax: 70,
      frames,
      themes: ALL_THEMES,
      socialKeys: ALL_SOCIALS,
      bioMax: 200,
    };
  }
  if (tier >= 4) {
    return {
      role,
      rankLabel: "Premium Annual VIP 💎",
      canBanner: true,
      canCustomTitle: true,
      statusMax: 140,
      frames,
      themes: ALL_THEMES,
      socialKeys: ALL_SOCIALS,
      bioMax: 400,
    };
  }
  if (tier >= 3) {
    return {
      role,
      rankLabel: "Premium Max",
      canBanner: true,
      canCustomTitle: false,
      statusMax: 70,
      frames,
      themes: ALL_THEMES,
      socialKeys: ALL_SOCIALS,
      bioMax: 220,
    };
  }
  if (tier >= 2) {
    return {
      role,
      rankLabel: "Premium Plus",
      canBanner: true,
      canCustomTitle: false,
      statusMax: 50,
      frames,
      themes: ALL_THEMES,
      socialKeys: ALL_SOCIALS,
      bioMax: 180,
    };
  }
  if (tier >= 1) {
    return {
      role,
      rankLabel: "Premium Lite",
      canBanner: true,
      canCustomTitle: false,
      statusMax: 45,
      frames,
      themes: ALL_THEMES,
      socialKeys: ALL_SOCIALS,
      bioMax: 160,
    };
  }
  return {
    role,
    rankLabel: "عضو",
    canBanner: true,
    canCustomTitle: false,
    statusMax: 40,
    frames,
    themes: ALL_THEMES,
    socialKeys: ALL_SOCIALS,
    bioMax: 140,
  };
}
