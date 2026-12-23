import { effectiveRole, ROLES } from "./roles.mjs";

// Fair graduated profile perks by role and Premium tier
export function profilePerks(user, tier = 0, envValue = process.env.ADMIN_EMAIL || "") {
  const role = effectiveRole(user, envValue);

  if (role === ROLES.ADMIN) {
    return {
      role,
      rankLabel: "أدمن رئيسي",
      canBanner: true,
      canCustomTitle: true,
      statusMax: 120,
      frames: ["default", "gold", "cyan", "fire", "violet"],
      themes: ["default", "neon", "gold", "ocean", "crimson", "aurora"],
      socialKeys: ["youtube", "discord", "instagram", "telegram"],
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
      frames: ["default", "cyan", "fire", "violet"],
      themes: ["default", "neon", "ocean", "crimson"],
      socialKeys: ["youtube", "discord"],
      bioMax: 240,
    };
  }
  if (role === ROLES.VIDEO_UPLOADER) {
    return {
      role,
      rankLabel: "رافع حلقات",
      canBanner: false,
      canCustomTitle: false,
      statusMax: 70,
      frames: ["default", "cyan", "fire"],
      themes: ["default", "neon", "ocean"],
      socialKeys: ["youtube"],
      bioMax: 200,
    };
  }
  if (role === ROLES.MANGA_UPLOADER) {
    return {
      role,
      rankLabel: "رافع مانجا",
      canBanner: false,
      canCustomTitle: false,
      statusMax: 70,
      frames: ["default", "cyan", "violet"],
      themes: ["default", "neon", "aurora"],
      socialKeys: ["discord"],
      bioMax: 200,
    };
  }
  if (tier >= 3) {
    return {
      role,
      rankLabel: "Premium Max",
      canBanner: false,
      canCustomTitle: false,
      statusMax: 70,
      frames: ["default", "gold", "cyan", "violet"],
      themes: ["default", "neon", "gold", "ocean", "crimson", "aurora"],
      socialKeys: [],
      bioMax: 220,
    };
  }
  if (tier >= 2) {
    return {
      role,
      rankLabel: "Premium Plus",
      canBanner: false,
      canCustomTitle: false,
      statusMax: 50,
      frames: ["default", "gold"],
      themes: ["default"],
      socialKeys: [],
      bioMax: 180,
    };
  }
  if (tier >= 1) {
    return {
      role,
      rankLabel: "Premium Lite",
      canBanner: false,
      canCustomTitle: false,
      statusMax: 45,
      frames: ["default"],
      themes: ["default"],
      socialKeys: [],
      bioMax: 160,
    };
  }
  return {
    role,
    rankLabel: "عضو",
    canBanner: false,
    canCustomTitle: false,
    statusMax: 40,
    frames: ["default"],
    themes: ["default"],
    socialKeys: [],
    bioMax: 140,
  };
}
