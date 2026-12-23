import { db } from "@/lib/db";
import { needUser, tierOf, guard } from "@/lib/auth";
import { THEMES, FRAMES } from "@/lib/themes";
import { profilePerks } from "@/lib/perks.mjs";
import { normalizeSocialUrl } from "@/lib/social.mjs";

export const PATCH = guard(async (req) => {
  const u = await needUser();
  const b = await req.json();
  const perks = profilePerks(u, tierOf(u));
  const d = {};

  if (typeof b.name === "string" && b.name.trim()) d.name = b.name.trim().slice(0, 60);
  if (typeof b.bio === "string") d.bio = b.bio.slice(0, perks.bioMax);
  if (typeof b.statusText === "string") d.statusText = b.statusText.trim().slice(0, perks.statusMax);

  if ("photo" in b && typeof b.photo === "string") {
    if (b.photo === "" || /^https?:\/\//i.test(b.photo) || (b.photo.startsWith("data:image/") && b.photo.length < 450000)) {
      d.photo = b.photo;
    } else {
      return Response.json({ error: "حجم الصورة الشخصية كبير جدًا، اختر صورة أصغر" }, { status: 400 });
    }
  }

  if (typeof b.emailAlerts === "boolean") d.emailAlerts = b.emailAlerts;

  if (b.theme && THEMES[b.theme] && perks.themes.includes(b.theme)) {
    d.theme = b.theme;
  }
  if (b.frameStyle && FRAMES[b.frameStyle] && perks.frames.includes(b.frameStyle)) {
    d.frameStyle = b.frameStyle;
  }

  if (perks.canBanner && "banner" in b && typeof b.banner === "string") {
    if (b.banner === "" || /^https?:\/\//i.test(b.banner) || (b.banner.startsWith("data:image/") && b.banner.length < 950000)) {
      d.banner = b.banner;
    } else {
      return Response.json({ error: "حجم صورة الغلاف كبير جدًا، اختر صورة أصغر" }, { status: 400 });
    }
  }

  if (perks.canCustomTitle && typeof b.adminTitle === "string") {
    d.adminTitle = b.adminTitle.trim().slice(0, 60);
  }
  if (perks.socialKeys.length > 0 && typeof b.social === "string") {
    try {
      const parsed = JSON.parse(b.social || "{}");
      const clean = {};
      for (const k of perks.socialKeys) {
        if (typeof parsed[k] === "string") clean[k] = normalizeSocialUrl(k, parsed[k]);
      }
      d.social = JSON.stringify(clean);
    } catch {}
  }

  return Response.json(await db.user.update({ where: { id: u.id }, data: d, select: { id: true } }));
});
