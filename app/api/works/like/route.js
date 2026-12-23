import { db } from "@/lib/db";
import { needUser, can, isAdmin, guard } from "@/lib/auth";

export const POST = guard(async (req) => {
  const me = await needUser();
  const { workId } = await req.json();
  if (!workId) return Response.json({ error: "عمل غير صالح" }, { status: 400 });

  const work = await db.work.findUnique({ where: { id: workId }, select: { id: true, userId: true, hidden: true } });
  const canMod = can(me, "comments:moderate") || isAdmin(me);
  if (!work || (work.hidden && work.userId !== me.id && !canMod)) {
    return Response.json({ error: "العمل غير متوفر" }, { status: 404 });
  }

  const key = { userId_workId: { userId: me.id, workId } };
  const existing = await db.workLike.findUnique({ where: key });
  let liked;
  if (existing) {
    await db.workLike.delete({ where: key });
    liked = false;
  } else {
    await db.workLike.create({ data: { userId: me.id, workId } });
    liked = true;
  }
  const count = await db.workLike.count({ where: { workId } });
  return Response.json({ liked, count });
});
