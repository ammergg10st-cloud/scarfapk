// Pure social link normalizer & parser (supports full URLs, bare domains, and @handles)

export const SOCIAL_ITEMS = [
  { key: "youtube", label: "YouTube", icon: "▶", color: "#ff3b5c", placeholder: "https://youtube.com/@username" },
  { key: "discord", label: "Discord", icon: "💬", color: "#5865f2", placeholder: "https://discord.gg/invite" },
  { key: "instagram", label: "Instagram", icon: "📷", color: "#e1306c", placeholder: "https://instagram.com/username" },
  { key: "telegram", label: "Telegram", icon: "✈", color: "#2aabee", placeholder: "https://t.me/username" },
];

export function normalizeSocialUrl(key, raw) {
  let s = String(raw || "").trim();
  if (!s) return "";
  if (/^(javascript|data|vbscript):/i.test(s)) return "";

  if (/^https?:\/\//i.test(s)) return s.slice(0, 260);
  if (/^www\./i.test(s)) return ("https://" + s).slice(0, 260);

  if (key === "youtube") {
    if (s.startsWith("@")) return `https://www.youtube.com/${s}`.slice(0, 260);
    if (/^(youtube\.com|youtu\.be)\//i.test(s)) return `https://${s}`.slice(0, 260);
    return `https://www.youtube.com/@${s.replace(/^\/+/, "")}`.slice(0, 260);
  }
  if (key === "instagram") {
    if (/^instagram\.com\//i.test(s)) return `https://${s}`.slice(0, 260);
    return `https://instagram.com/${s.replace(/^[@/]+/, "")}`.slice(0, 260);
  }
  if (key === "telegram") {
    if (/^(t\.me|telegram\.me)\//i.test(s)) return `https://${s}`.slice(0, 260);
    return `https://t.me/${s.replace(/^[@/]+/, "")}`.slice(0, 260);
  }
  if (key === "discord") {
    if (/^(discord\.gg|discord\.com|discordapp\.com)\//i.test(s)) return `https://${s}`.slice(0, 260);
    return `https://discord.gg/${s.replace(/^\/+/, "")}`.slice(0, 260);
  }
  return "";
}

export function parseSocialLinks(raw) {
  try {
    const j = typeof raw === "string" ? JSON.parse(raw || "{}") : raw || {};
    return SOCIAL_ITEMS.map((item) => {
      const url = normalizeSocialUrl(item.key, j?.[item.key]);
      return url ? { ...item, url } : null;
    }).filter(Boolean);
  } catch {
    return [];
  }
}

export function parseSocialMap(raw) {
  try {
    const j = typeof raw === "string" ? JSON.parse(raw || "{}") : raw || {};
    return {
      youtube: typeof j.youtube === "string" ? j.youtube : "",
      discord: typeof j.discord === "string" ? j.discord : "",
      instagram: typeof j.instagram === "string" ? j.instagram : "",
      telegram: typeof j.telegram === "string" ? j.telegram : "",
    };
  } catch {
    return { youtube: "", discord: "", instagram: "", telegram: "" };
  }
}
