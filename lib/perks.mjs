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
const DECO_FRAMES = [
  "deco_star",
  "deco_fangs",
  "deco_devil",
  "deco_cosmic",
  "deco_solar",
  "deco_splash",
  "deco_katana",
  "deco_runes",
];
const ALL_SUBSCRIBER_FRAMES = [...FREE_FRAMES, ...DECO_FRAMES];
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
  const frames = tier >= 1 ? ALL_SUBSCRIBER_FRAMES : FREE_FRAMES;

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
