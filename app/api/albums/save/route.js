import { db } from "@/lib/db";
import { needUser, guard } from "@/lib/auth";

export const POST = guard(async (req) => {
  const u = await needUser();
  const b = await req.json();
  const albumId = String(b.albumId || "").trim();
  if (!albumId) return Response.json({ error: "معرّف الألبوم مفقود" }, { status: 400 });

  const album = await db.album.findUnique({ where: { id: albumId }, select: { id: true } });
  if (!album) return Response.json({ error: "الألبوم غير موجود" }, { status: 404 });

  const existing = await db.albumSave.findUnique({
    where: { userId_albumId: { userId: u.id, albumId } },
  });

  let saved = false;
  if (existing) {
    await db.albumSave.delete({ where: { userId_albumId: { userId: u.id, albumId } } });
    saved = false;
  } else {
    await db.albumSave.create({ data: { userId: u.id, albumId } });
    saved = true;
  }

  const saveCount = await db.albumSave.count({ where: { albumId } });
  return Response.json({ ok: true, saved, saveCount });
});
