import { getUser, isAdmin, needAdmin, guard } from "@/lib/auth";
import { canSeeDiscord } from "@/lib/discord.mjs";
import { getDiscordConfig, saveDiscordConfig } from "@/lib/settings";
import { logActivity } from "@/lib/activity";

export const GET = guard(async () => {
  const u = await getUser();
  const cfg = await getDiscordConfig();
  if (isAdmin(u)) {
    return Response.json(cfg);
  }
  if (canSeeDiscord(cfg, u)) {
    return Response.json({ enabled: true, url: cfg.url, label: cfg.label, visibility: cfg.visibility });
  }
  return Response.json({ enabled: false, url: "" });
});

export const PUT = guard(async (req) => {
  const me = await needAdmin();
  const b = await req.json();
  const saved = await saveDiscordConfig(b);
  await logActivity({
    user: me,
    action: "update",
    entityType: "discord",
    entityId: "team_discord",
    title: saved.label,
    details: `${saved.enabled ? "مفعّل" : "معطّل"} • الظهور: ${saved.visibility} • محددون: ${saved.allowedUserIds.length}`,
  });
  return Response.json(saved);
});
