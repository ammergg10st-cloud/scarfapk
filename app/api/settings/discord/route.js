import { getUser, isAdmin, needAdmin, guard } from "@/lib/auth";
import { canSeeDiscord, normalizeDiscordUrl } from "@/lib/discord.mjs";
import { getDiscordConfig, saveDiscordConfig } from "@/lib/settings";
import { logActivity } from "@/lib/activity";

const NO_CACHE = { "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0" };

export const GET = guard(async () => {
  const u = await getUser();
  const cfg = await getDiscordConfig();
  const visible = canSeeDiscord(cfg, u);
  if (isAdmin(u)) {
    return Response.json({ ...cfg, visible }, { headers: NO_CACHE });
  }
  if (visible) {
    return Response.json(
      { visible: true, enabled: true, url: cfg.url, label: cfg.label, visibility: cfg.visibility },
      { headers: NO_CACHE }
    );
  }
  return Response.json({ visible: false, enabled: false, url: "" }, { headers: NO_CACHE });
});

export const PUT = guard(async (req) => {
  const me = await needAdmin();
  const b = await req.json();
  const rawUrl = String(b.url || "").trim();
  const cleanUrl = normalizeDiscordUrl(rawUrl);

  if (b.enabled && !cleanUrl) {
    return Response.json(
      { error: "ضع رابط ديسكورد صحيح (مثل https://discord.gg/... أو https://discord.com/channels/...)" },
      { status: 400, headers: NO_CACHE }
    );
  }
  if (rawUrl && !cleanUrl) {
    return Response.json(
      { error: "رابط الديسكورد غير صالح — تأكد إنه يبدأ بـ https://discord.gg/ أو https://discord.com/" },
      { status: 400, headers: NO_CACHE }
    );
  }

  const saved = await saveDiscordConfig({ ...b, url: cleanUrl });
  const visible = canSeeDiscord(saved, me);
  await logActivity({
    user: me,
    action: "update",
    entityType: "discord",
    entityId: "team_discord",
    title: saved.label,
    details: `${saved.enabled ? "مفعّل" : "معطّل"} • الظهور: ${saved.visibility} • محددون: ${saved.allowedUserIds.length}`,
  });
  return Response.json({ ...saved, visible }, { headers: NO_CACHE });
});
