import { db } from "@/lib/db";
import { needPerm, needAdmin, guard } from "@/lib/auth";
import { markNotificationsRemoved } from "@/lib/notify";
import { logActivity } from "@/lib/activity";
import { normalizeCategoryInput } from "@/lib/categories.mjs";

export const PATCH = guard(async (req, { params }) => {
  const me = await needPerm("manga:manage");
  const b = await req.json();
  const d = {};
  for (const k of ["title", "orig", "description", "status", "cover", "hidden"]) {
    if (k in b) d[k] = b[k];
  }
  if ("category" in b) d.category = normalizeCategoryInput(b.category);
  const u = await db.manga.update({ where: { id: params.id }, data: d });
  await logActivity({ user: me, action: "hidden" in b && Object.keys(d).length === 1 ? (b.hidden ? "hide" : "show") : "update", entityType: "manga", entityId: u.id, title: u.title });
  return Response.json(u);
});

export const DELETE = guard(async (_r, { params }) => {
  const me = await needAdmin();
  const cur = await db.manga.findUnique({ where: { id: params.id }, select: { title: true } });
  await db.manga.delete({ where: { id: params.id } });
  await markNotificationsRemoved([`/manga/${params.id}`]);
  await logActivity({ user: me, action: "delete", entityType: "manga", entityId: params.id, title: cur?.title || params.id });
  return Response.json({ ok: true });
});
