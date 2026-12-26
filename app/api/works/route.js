import { db } from "@/lib/db";
import { getUser, needUser, can, isAdmin, guard } from "@/lib/auth";
import { notifyNewContent, markNotificationsRemoved } from "@/lib/notify";
import { logActivity } from "@/lib/activity";

const KINDS = ["تصميم", "رسم", "مونتاج", "دوبلاج", "كتابة", "ترجمة", "موسيقى", "أخرى"];

const cleanImage = (val) => {
  if (typeof val !== "string") return "";
  const s = val.trim();
  if (!s) return "";
  if (/^https?:\/\//i.test(s)) return s.slice(0, 500);
  if (s.startsWith("data:image/") && s.length < 700000) return s;
  return null;
};

const cleanLink = (val) => {
  if (typeof val !== "string") return "";
  const s = val.trim();
  if (!s) return "";
  return /^https?:\/\//i.test(s) ? s.slice(0, 500) : null;
};

export const GET = guard(async (req) => {
  const me = await getUser();
  const sp = new URL(req.url).searchParams;
  const userId = sp.get("userId") || "";
  const kind = sp.get("kind") || "";
  const canMod = can(me, "comments:moderate") || isAdmin(me);

  const where = {
    ...(userId ? { userId } : {}),
    ...(kind && KINDS.includes(kind) ? { kind } : {}),
    ...(canMod || (me && userId === me.id) ? {} : { hidden: false }),
  };

  const rows = await db.work.findMany({
    where,
    orderBy: { createdAt: "desc" },
    take: 80,
    include: {
      user: {
        select: {
          id: true,
          name: true,
          photo: true,
          role: true,
          adminTitle: true,
          tier: true,
          premiumUntil: true,
          frameStyle: true,
        },
      },
      _count: {
        select: { likes: true, comments: true },
      },
      ...(me ? { likes: { where: { userId: me.id }, select: { userId: true } } } : {}),
    },
  });
  return Response.json(
    rows.map(({ user, _count, likes, ...w }) => ({
      ...w,
      likeCount: _count?.likes || 0,
      commentCount: _count?.comments || 0,
      liked: Array.isArray(likes) ? likes.length > 0 : false,
      user: {
        id: user.id,
        name: user.name,
        photo: user.photo,
        role: user.role,
        adminTitle: user.adminTitle,
        tier: user.tier,
        frameStyle: user.frameStyle,
      },
    }))
  );
});

export const POST = guard(async (req) => {
  const me = await needUser();
  const b = await req.json();
  const title = String(b.title || "").trim().slice(0, 120);
  if (!title) return Response.json({ error: "اكتب عنوان العمل" }, { status: 400 });

  const image = cleanImage(b.image);
  if (image === null) return Response.json({ error: "حجم الصورة كبير أو الرابط غير صالح" }, { status: 400 });

  const link = cleanLink(b.link);
  if (link === null) return Response.json({ error: "الرابط الخارجي يجب أن يبدأ بـ https://" }, { status: 400 });

  const kind = KINDS.includes(b.kind) ? b.kind : "أخرى";
  const description = String(b.description || "").trim().slice(0, 600);
  const chunked = Boolean(b.chunked);

  const work = await db.work.create({
    data: {
      userId: me.id,
      title,
      description,
      kind,
      image,
      link,
      hidden: chunked ? true : false,
      mediaMime: typeof b.mediaMime === "string" ? b.mediaMime.slice(0, 100) : "",
      mediaName: typeof b.mediaName === "string" ? b.mediaName.slice(0, 140) : "",
    },
  });

  if (!chunked) {
    await notifyNewContent({
      title: `${me.name} نشر عملًا جديدًا: ${title}`,
      body: `${kind}${description ? " • " + description.slice(0, 100) : ""}`,
      link: `/work/${work.id}`,
      kind: "work",
    });
  }
  await logActivity({ user: me, action: "create", entityType: "work", entityId: work.id, title, details: kind });

  return Response.json({ ...work, likeCount: 0, commentCount: 0, liked: false });
});

export const PATCH = guard(async (req) => {
  const me = await needUser();
  const b = await req.json();
  const cur = await db.work.findUnique({ where: { id: b.id } });
  if (!cur) return Response.json({ error: "العمل غير موجود" }, { status: 404 });

  const canMod = can(me, "comments:moderate") || isAdmin(me);
  if (cur.userId !== me.id && !canMod) {
    return Response.json({ error: "غير مسموح" }, { status: 403 });
  }

  const d = {};
  if (typeof b.title === "string" && b.title.trim()) d.title = b.title.trim().slice(0, 120);
  if (typeof b.description === "string") d.description = b.description.trim().slice(0, 600);
  if (KINDS.includes(b.kind)) d.kind = b.kind;
  if ("hidden" in b) d.hidden = !!b.hidden;
  if ("image" in b) {
    const img = cleanImage(b.image);
    if (img === null) return Response.json({ error: "حجم الصورة كبير أو الرابط غير صالح" }, { status: 400 });
    d.image = img;
  }
  if ("link" in b) {
    const lnk = cleanLink(b.link);
    if (lnk === null) return Response.json({ error: "الرابط يجب أن يبدأ بـ https://" }, { status: 400 });
    d.link = lnk;
  }
  if (b.clearMedia) {
    await db.workChunk.deleteMany({ where: { workId: cur.id } }).catch(() => {});
    d.mediaUrl = "";
    d.mediaMime = "";
    d.mediaName = "";
    d.hasChunks = false;
    d.sizeBytes = 0;
  }

  return Response.json(await db.work.update({ where: { id: cur.id }, data: d }));
});

export const DELETE = guard(async (req) => {
  const me = await needUser();
  const id = new URL(req.url).searchParams.get("id");
  const cur = await db.work.findUnique({ where: { id } });
  if (!cur) return Response.json({ ok: true });

  const canMod = can(me, "comments:moderate") || isAdmin(me);
  if (cur.userId !== me.id && !canMod) {
    return Response.json({ error: "غير مسموح" }, { status: 403 });
  }
  await db.work.delete({ where: { id } });
  await markNotificationsRemoved([`/work/${id}`]);
  return Response.json({ ok: true });
});
