import { db } from "@/lib/db";
import { needAdmin, needPerm, guard } from "@/lib/auth";
import { markNotificationsRemoved } from "@/lib/notify";
export const PATCH = guard(async (req, { params }) => {
  await needPerm("anime:edit");
  const b = await req.json(), d = {};
  for (const k of ["title", "orig", "description", "category", "type", "status", "cover", "hidden"]) if (k in b) d[k] = b[k];
  if ("year" in b) d.year = b.year ? +b.year : null;
  return Response.json(await db.anime.update({ where: { id: params.id }, data: d }));
});
export const DELETE = guard(async (_r, { params }) => {
  await needAdmin();
  await db.anime.delete({ where: { id: params.id } });
  await markNotificationsRemoved([`/anime/${params.id}`]);
  return Response.json({ ok: true });
});
