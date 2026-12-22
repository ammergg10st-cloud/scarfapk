import { db } from "@/lib/db";
import { needPerm, needAdmin, guard } from "@/lib/auth";

export const PATCH = guard(async (req, { params }) => {
  await needPerm("manga:manage");
  const b = await req.json();
  const d = {};
  for (const k of ["title", "orig", "description", "category", "status", "cover", "hidden"]) {
    if (k in b) d[k] = b[k];
  }
  return Response.json(await db.manga.update({ where: { id: params.id }, data: d }));
});

export const DELETE = guard(async (_r, { params }) => {
  await needAdmin();
  await db.manga.delete({ where: { id: params.id } });
  return Response.json({ ok: true });
});
