import { db } from "@/lib/db";
import { canSeeDiscord, DEFAULT_DISCORD_CFG, parseDiscordConfig, sanitizeDiscordConfig } from "@/lib/discord.mjs";

const DISCORD_KEY = "team_discord";

export async function getDiscordConfig() {
  try {
    const row = await db.siteSetting.findUnique({ where: { key: DISCORD_KEY } });
    if (!row?.value) return { ...DEFAULT_DISCORD_CFG };
    return parseDiscordConfig(row.value);
  } catch {
    return { ...DEFAULT_DISCORD_CFG };
  }
}

export async function saveDiscordConfig(input) {
  const cfg = sanitizeDiscordConfig(input);
  await db.siteSetting.upsert({
    where: { key: DISCORD_KEY },
    create: { key: DISCORD_KEY, value: JSON.stringify(cfg) },
    update: { value: JSON.stringify(cfg) },
  });
  return cfg;
}

export async function getDiscordForUser(user) {
  const cfg = await getDiscordConfig();
  if (!canSeeDiscord(cfg, user)) return null;
  return { url: cfg.url, label: cfg.label || "ديسكورد التيم" };
}
