import { db } from "@/lib/db";
import { getUser, needUser, isAdmin, can, tierOf, guard } from "@/lib/auth";
import { notifyAdmins } from "@/lib/notify";

export const dynamic = "force-dynamic";

const ALLOWED_STATUS = ["open", "planned", "dubbing", "done", "rejected"];

export const GET = guard(async () => {
  const me = await getUser();
  const rows = await db.animeRequest.findMany({
    orderBy: { createdAt: "desc" },
    take: 100,
    include: {
      user: {
        select: { id: true, name: true, photo: true, tier: true, premiumUntil: true },
      },
      _count: { select: { votes: true } },
      ...(me ? { votes: { where: { userId: me.id }, select: { userId: true } } } : {}),
    },
  });

  const items = rows.map((r) => ({
    id: r.id,
    title: r.title,
    genre: r.genre,
    note: r.note,
    status: r.status,
    createdAt: r.createdAt.toISOString(),
    voteCount: r._count?.votes || 0,
    voted: Array.isArray(r.votes) ? r.votes.length > 0 : false,
    userId: r.userId,
    user: {
      id: r.user?.id || r.userId,
      name: r.user?.name || "عضو",
      photo: r.user?.photo || "",
      tier: tierOf(r.user),
    },
  }));

  items.sort((a, b) => b.voteCount - a.voteCount || new Date(b.createdAt) - new Date(a.createdAt));
  return Response.json(items);
});

export const POST = guard(async (req) => {
  const me = await needUser();
  const b = await req.json();
  const title = String(b.title || "").trim().slice(0, 120);
  if (title.length < 2) {
    return Response.json({ error: "اكتب اسم الأنمي أو الفيلم المطلوب" }, { status: 400 });
  }
  const genre = String(b.genre || "أكشن").trim().slice(0, 40) || "أكشن";
  const note = String(b.note || "").trim().slice(0, 300);

  const created = await db.animeRequest.create({
    data: {
      userId: me.id,
      title,
      genre,
      note,
      status: "open",
      votes: { create: { userId: me.id } },
    },
  });

  await notifyAdmins({
    title: `🗳️ طلب دبلجة جديد: ${title}`,
    body: `${me.name} اقترح «${title}» (${genre})`,
    link: "/requests",
    kind: "sub_admin",
  }).catch(() => {});

  return Response.json({
    id: created.id,
    title: created.title,
    genre: created.genre,
    note: created.note,
    status: created.status,
    createdAt: created.createdAt.toISOString(),
    voteCount: 1,
    voted: true,
    userId: me.id,
    user: { id: me.id, name: me.name, photo: me.photo || "", tier: tierOf(me) },
  });
});

export const PATCH = guard(async (req) => {
  const me = await needUser();
  const canManage = isAdmin(me) || can(me, "anime:edit");
  if (!canManage) return Response.json({ error: "غير مسموح" }, { status: 403 });
  const b = await req.json();
  const id = String(b.id || "").trim();
  const status = String(b.status || "").trim();
  if (!id || !ALLOWED_STATUS.includes(status)) {
    return Response.json({ error: "بيانات غير صالحة" }, { status: 400 });
  }
  const updated = await db.animeRequest.update({ where: { id }, data: { status } });
  return Response.json({ ok: true, id: updated.id, status: updated.status });
});

export const DELETE = guard(async (req) => {
  const me = await needUser();
  const id = new URL(req.url).searchParams.get("id") || "";
  if (!id) return Response.json({ error: "معرّف مفقود" }, { status: 400 });
  const cur = await db.animeRequest.findUnique({ where: { id }, select: { userId: true } });
  if (!cur) return Response.json({ ok: true });
  const canManage = isAdmin(me) || can(me, "anime:delete");
  if (cur.userId !== me.id && !canManage) {
    return Response.json({ error: "غير مسموح" }, { status: 403 });
  }
  await db.animeRequest.delete({ where: { id } });
  return Response.json({ ok: true });
});
