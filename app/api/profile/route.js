import { db } from "@/lib/db";
import { needUser, tierOf, guard } from "@/lib/auth";
import { THEMES } from "@/lib/themes";
export const PATCH = guard(async (req) => {
  const u = await needUser();
  const b = await req.json(), d = {};
  if (typeof b.name === "string" && b.name.trim()) d.name = b.name.trim().slice(0, 60);
  if (typeof b.bio === "string") d.bio = b.bio.slice(0, 300);
  if (typeof b.photo === "string" && (b.photo === "" || (b.photo.startsWith("data:image/") && b.photo.length < 200000))) d.photo = b.photo;
  if (typeof b.emailAlerts === "boolean") d.emailAlerts = b.emailAlerts;
  if (b.theme && THEMES[b.theme] && tierOf(u) >= 3) d.theme = b.theme;
  return Response.json(await db.user.update({ where: { id: u.id }, data: d, select: { id: true } }));
});
