import { db } from "@/lib/db";
import { needUser, can, isAdmin, guard } from "@/lib/auth";
import { notifyNewContent } from "@/lib/notify";

export const POST = guard(async (req) => {
  const me = await needUser();
  const { workId, text } = await req.json();
  const clean = String(text || "").trim().slice(0, 400);
  if (!workId || !clean) {
    return Response.json({ error: "اكتب تعليقك أولًا" }, { status: 400 });
  }

  const work = await db.work.findUnique({
    where: { id: workId },
    select: { id: true, userId: true, title: true, hidden: true },
  });
  const canMod = can(me, "comments:moderate") || isAdmin(me);
  if (!work || (work.hidden && work.userId !== me.id && !canMod)) {
    return Response.json({ error: "العمل غير متوفر" }, { status: 404 });
  }

  const c = await db.workComment.create({
    data: { workId, userId: me.id, text: clean },
    include: {
      user: { select: { id: true, name: true, photo: true, role: true, tier: true, premiumUntil: true } },
    },
  });

  if (work.userId !== me.id) {
    await notifyNewContent({
      title: `💬 تعليق جديد من ${me.name} على "${work.title}"`,
      body: clean.slice(0, 120),
      link: `/work/${work.id}`,
      kind: "work",
    });
  }

  return Response.json({
    id: c.id,
    text: c.text,
    createdAt: c.createdAt,
    userId: c.userId,
    user: {
      id: c.user.id,
      name: c.user.name,
      photo: c.user.photo,
      role: c.user.role,
      tier: c.user.tier > 0 && (!c.user.premiumUntil || c.user.premiumUntil > new Date()) ? c.user.tier : 0,
    },
  });
});

export const DELETE = guard(async (req) => {
  const me = await needUser();
  const id = new URL(req.url).searchParams.get("id");
  if (!id) return Response.json({ error: "معرّف غير صالح" }, { status: 400 });

  const c = await db.workComment.findUnique({
    where: { id },
    include: { work: { select: { userId: true } } },
  });
  if (!c) return Response.json({ ok: true });

  const canMod = can(me, "comments:moderate") || isAdmin(me);
  if (c.userId !== me.id && c.work.userId !== me.id && !canMod) {
    return Response.json({ error: "غير مسموح بحذف هذا التعليق" }, { status: 403 });
  }

  await db.workComment.delete({ where: { id } });
  return Response.json({ ok: true });
});
