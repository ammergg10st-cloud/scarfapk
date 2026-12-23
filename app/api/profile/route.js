import { db } from "@/lib/db";
import { needUser, isAdmin, isStaff, tierOf, guard } from "@/lib/auth";
import { THEMES, FRAMES } from "@/lib/themes";

export const PATCH = guard(async (req) => {
  const u = await needUser();
  const b = await req.json();
  const d = {};
  const adminOrStaff = isAdmin(u) || isStaff(u);

  if (typeof b.name === "string" && b.name.trim()) d.name = b.name.trim().slice(0, 60);
  if (typeof b.bio === "string") d.bio = b.bio.slice(0, 300);
  if (typeof b.photo === "string" && (b.photo === "" || (b.photo.startsWith("data:image/") && b.photo.length < 300000) || /^https?:\/\//i.test(b.photo))) {
    d.photo = b.photo;
  }
  if (typeof b.emailAlerts === "boolean") d.emailAlerts = b.emailAlerts;

  // All themes unlocked for Admins/Staff or Premium Max
  if (b.theme && THEMES[b.theme] && (adminOrStaff || tierOf(u) >= 3)) d.theme = b.theme;

  // Extra customization unlocked for Admins/Staff
  if (adminOrStaff) {
    if (typeof b.banner === "string" && (b.banner === "" || (b.banner.startsWith("data:image/") && b.banner.length < 550000) || /^https?:\/\//i.test(b.banner))) {
      d.banner = b.banner;
    }
    if (typeof b.adminTitle === "string") d.adminTitle = b.adminTitle.trim().slice(0, 60);
    if (typeof b.statusText === "string") d.statusText = b.statusText.trim().slice(0, 120);
    if (typeof b.social === "string") d.social = b.social.slice(0, 600);
    if (b.frameStyle && FRAMES[b.frameStyle]) d.frameStyle = b.frameStyle;
  }

  return Response.json(await db.user.update({ where: { id: u.id }, data: d, select: { id: true } }));
});
