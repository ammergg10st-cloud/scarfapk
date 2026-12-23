import { db } from "@/lib/db";
import { needUser, can, isAdmin, guard } from "@/lib/auth";

export const POST = guard(async (req) => {
  const me = await needUser();
  const { trackId, text } = await req.json();
  const clean = String(text || "").trim().slice(0, 500);
  if (!trackId || !clean) {
    return Response.json({ error: "اكتب تعليقك أولًا" }, { status: 400 });
  }
  const exists = await db.track.findUnique({ where: { id: trackId }, select: { id: true } });
  if (!exists) return Response.json({ error: "الأغنية غير موجودة" }, { status: 404 });

  const c = await db.trackComment.create({
    data: { trackId, userId: me.id, text: clean },
    include: {
      user: { select: { id: true, name: true, photo: true, role: true, tier: true } },
    },
  });
  return Response.json({
    id: c.id,
    text: c.text,
    createdAt: c.createdAt,
    userId: c.userId,
    user: c.user,
  });
});

export const DELETE = guard(async (req) => {
  const me = await needUser();
  const id = new URL(req.url).searchParams.get("id");
  const cur = await db.trackComment.findUnique({ where: { id } });
  if (!cur) return Response.json({ ok: true });
  const canMod = can(me, "comments:moderate") || isAdmin(me);
  if (cur.userId !== me.id && !canMod) {
    return Response.json({ error: "غير مسموح" }, { status: 403 });
  }
  await db.trackComment.delete({ where: { id } });
  return Response.json({ ok: true });
});
