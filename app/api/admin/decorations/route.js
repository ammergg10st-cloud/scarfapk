import { db } from "@/lib/db";
import { needAdmin, guard } from "@/lib/auth";
import { FRAMES, PAID_FRAME_KEYS } from "@/lib/themes";
import { notifyUser } from "@/lib/notify";
import { logActivity } from "@/lib/activity";

export const GET = guard(async (req) => {
  await needAdmin();
  const userId = new URL(req.url).searchParams.get("userId") || "";
  const rows = await db.userDecoration.findMany({
    where: userId ? { userId } : {},
    orderBy: { createdAt: "desc" },
  });
  const now = Date.now();
  return Response.json(
    rows.filter((r) => !r.expiresAt || new Date(r.expiresAt).getTime() > now)
  );
});

// Grant one or ALL paid JoJo frames for a custom duration (hours/days) or permanent
export const POST = guard(async (req) => {
  const me = await needAdmin();
  const b = await req.json();
  const userId = String(b.userId || "").trim();
  const target = await db.user.findUnique({ where: { id: userId }, select: { id: true, name: true } });
  if (!target) return Response.json({ error: "المستخدم غير موجود" }, { status: 404 });

  const keys =
    b.frameKey === "ALL"
      ? PAID_FRAME_KEYS
      : PAID_FRAME_KEYS.includes(b.frameKey)
      ? [b.frameKey]
      : [];
  if (!keys.length) return Response.json({ error: "اختر إطارًا صالحًا" }, { status: 400 });

  const permanent = Boolean(b.permanent);
  let expiresAt = null;
  let durationLabel = "دائم (مدى الحياة)";

  if (!permanent) {
    const unit = b.unit === "hours" ? "hours" : "days";
    const amount = Math.max(1, Math.min(unit === "hours" ? 720 : 3650, Math.round(Number(b.amount) || 0)));
    if (!amount) return Response.json({ error: "حدد مدة صحيحة" }, { status: 400 });
    const ms = unit === "hours" ? amount * 3600e3 : amount * 86400e3;
    expiresAt = new Date(Date.now() + ms);
    durationLabel = unit === "hours" ? `${amount} ساعة` : `${amount} يوم`;
  }

  await Promise.all(
    keys.map((frameKey) =>
      db.userDecoration.upsert({
        where: { userId_frameKey: { userId, frameKey } },
        create: { userId, frameKey, expiresAt, grantedBy: me.name || me.email || "Admin" },
        update: { expiresAt, grantedBy: me.name || me.email || "Admin" },
      })
    )
  );

  const label =
    keys.length === PAID_FRAME_KEYS.length
      ? "جميع إطارات JoJo (10 إطارات)"
      : FRAMES[keys[0]]?.n || keys[0];

  await Promise.all([
    notifyUser({
      userId,
      title: `🎁 تم فتح إطار: ${label}`,
      body: permanent
        ? "تم تفعيل الإطار لك بشكل دائم على حسابك! جرّبه الآن من البروفايل."
        : `تم إعطاؤك الإطار للتجربة لمدة ${durationLabel}. افتح بروفايلك لتطبيقه قبل انتهاء المدة!`,
      link: "/profile",
      kind: "deco_gift",
    }),
    logActivity({
      user: me,
      action: "update",
      entityType: "user",
      entityId: userId,
      title: `إطار لـ ${target.name}`,
      details: `${label} • ${durationLabel}`,
    }),
  ]);

  return Response.json({ ok: true, count: keys.length, expiresAt, durationLabel });
});

// Revoke one or ALL granted paid frames from a user
export const DELETE = guard(async (req) => {
  const me = await needAdmin();
  const url = new URL(req.url);
  const userId = url.searchParams.get("userId") || "";
  const frameKey = url.searchParams.get("frameKey") || "";
  if (!userId) return Response.json({ error: "معرّف المستخدم مفقود" }, { status: 400 });

  if (frameKey === "ALL") {
    await db.userDecoration.deleteMany({ where: { userId } });
  } else if (frameKey) {
    await db.userDecoration.deleteMany({ where: { userId, frameKey } });
  } else {
    return Response.json({ error: "حدد الإطار" }, { status: 400 });
  }

  // If the user is currently wearing a revoked frame, reset cleanly to default
  const u = await db.user.findUnique({ where: { id: userId }, select: { frameStyle: true, name: true } });
  if (u && (frameKey === "ALL" ? PAID_FRAME_KEYS.includes(u.frameStyle) : u.frameStyle === frameKey)) {
    await db.user.update({ where: { id: userId }, data: { frameStyle: "default" } });
  }

  await logActivity({
    user: me,
    action: "delete",
    entityType: "user",
    entityId: userId,
    title: `سحب إطار من ${u?.name || userId}`,
    details: frameKey === "ALL" ? "جميع إطارات JoJo" : FRAMES[frameKey]?.n || frameKey,
  });

  return Response.json({ ok: true });
});
