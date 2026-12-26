import { db } from "@/lib/db";
import { needAdmin, needPerm, guard } from "@/lib/auth";
import { markNotificationsRemoved } from "@/lib/notify";
import { logActivity } from "@/lib/activity";
import { normalizeCategoryInput } from "@/lib/categories.mjs";
export const PATCH = guard(async (req, { params }) => {
  const me = await needPerm("anime:edit");
  const b = await req.json(), d = {};
  for (const k of ["title", "orig", "seriesGroup", "description", "type", "status", "cover", "hidden"]) if (k in b) d[k] = b[k];
  if ("category" in b) d.category = normalizeCategoryInput(b.category);
  if ("year" in b) d.year = b.year ? +b.year : null;
  const u = await db.anime.update({ where: { id: params.id }, data: d });
  await logActivity({ user: me, action: "hidden" in b && Object.keys(d).length === 1 ? (b.hidden ? "hide" : "show") : "update", entityType: "anime", entityId: u.id, title: u.title });
  return Response.json(u);
});
export const DELETE = guard(async (_r, { params }) => {
  const me = await needAdmin();
  const cur = await db.anime.findUnique({ where: { id: params.id }, select: { title: true } });
  await db.anime.delete({ where: { id: params.id } });
  await markNotificationsRemoved([`/anime/${params.id}`]);
  await logActivity({ user: me, action: "delete", entityType: "anime", entityId: params.id, title: cur?.title || params.id });
  return Response.json({ ok: true });
});
