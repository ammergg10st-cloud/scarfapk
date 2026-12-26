// Pure helpers for Team Discord icon configuration & visibility checks
import { effectiveRole, ROLES, STAFF_ROLES } from "./roles.mjs";

export const DISCORD_VISIBILITY = ["admin", "team", "selected", "all"];

export const DEFAULT_DISCORD_CFG = {
  enabled: false,
  url: "",
  label: "ديسكورد التيم",
  visibility: "team",
  allowedUserIds: [],
};

export function normalizeDiscordUrl(raw) {
  const s = String(raw || "")
    .replace(/[\u200B-\u200F\u202A-\u202E\u2066-\u2069]/g, "")
    .trim();
  if (!s) return "";
  if (/^(javascript|data|vbscript):/i.test(s)) return "";
  if (/^https?:\/\/(discord\.gg|discord\.com|discordapp\.com|ptb\.discord\.com|canary\.discord\.com)\//i.test(s)) {
    return s.slice(0, 400);
  }
  if (/^https?:\/\//i.test(s)) return s.slice(0, 400);
  if (/^(www\.)?(discord\.gg|discord\.com|discordapp\.com)\//i.test(s)) {
    return ("https://" + s.replace(/^www\./i, "")).slice(0, 400);
  }
  if (/^[A-Za-z0-9_-]{3,40}$/.test(s)) {
    return `https://discord.gg/${s}`;
  }
  return "";
}

export function sanitizeDiscordConfig(input = {}) {
  const enabled = Boolean(input.enabled);
  const url = normalizeDiscordUrl(input.url);
  const label = String(input.label || "ديسكورد التيم").trim().slice(0, 40) || "ديسكورد التيم";
  const visibility = DISCORD_VISIBILITY.includes(input.visibility) ? input.visibility : "team";
  const allowedUserIds = Array.isArray(input.allowedUserIds)
    ? [...new Set(input.allowedUserIds.map((x) => String(x || "").trim()).filter(Boolean))].slice(0, 500)
    : [];
  return { enabled, url, label, visibility, allowedUserIds };
}

export function parseDiscordConfig(raw) {
  try {
    const parsed = typeof raw === "string" ? JSON.parse(raw || "{}") : raw || {};
    return sanitizeDiscordConfig(parsed);
  } catch {
    return { ...DEFAULT_DISCORD_CFG };
  }
}

export function canSeeDiscord(cfg, user, envValue = process.env.ADMIN_EMAIL || "") {
  if (!cfg?.enabled || !cfg?.url) return false;
  if (cfg.visibility === "all") return true;
  if (!user) return false;
  // "selected" is STRICT: only the exact checked user IDs can see the icon (even admins must be checked!)
  if (cfg.visibility === "selected") {
    return Array.isArray(cfg.allowedUserIds) && cfg.allowedUserIds.includes(user.id);
  }
  const role = effectiveRole(user, envValue);
  if (role === ROLES.ADMIN) return true;
  if (cfg.visibility === "admin") return false;
  if (cfg.visibility === "team") return STAFF_ROLES.includes(role);
  return false;
}

export function isVideoMediaUrl(url) {
  const s = String(url || "").trim();
  if (!s) return false;
  if (/^data:video\//i.test(s)) return true;
  return /\.(mp4|webm|mov|m4v|ogv)(\?|#|$)/i.test(s);
}
