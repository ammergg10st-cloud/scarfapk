import { db } from "@/lib/db";
import { needUser, guard } from "@/lib/auth";

export const POST = guard(async (req) => {
  const me = await needUser();
  const { trackId } = await req.json();
  if (!trackId) return Response.json({ error: "معرّف الأغنية مفقود" }, { status: 400 });

  const exists = await db.track.findUnique({ where: { id: trackId }, select: { id: true } });
  if (!exists) return Response.json({ error: "الأغنية غير موجودة" }, { status: 404 });

  const cur = await db.trackSave.findUnique({
    where: { userId_trackId: { userId: me.id, trackId } },
  });
  let saved;
  if (cur) {
    await db.trackSave.delete({ where: { userId_trackId: { userId: me.id, trackId } } });
    saved = false;
  } else {
    await db.trackSave.create({ data: { userId: me.id, trackId } });
    saved = true;
  }
  const saveCount = await db.trackSave.count({ where: { trackId } });
  return Response.json({ saved, saveCount });
});
