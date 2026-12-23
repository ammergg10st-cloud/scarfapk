import { db } from "@/lib/db";
import { getUser, guard } from "@/lib/auth";
import { validPushSubscription } from "@/lib/push-utils.mjs";

export const POST = guard(async (req) => {
  const u = await getUser();
  const body = await req.json().catch(() => null);
  const sub = validPushSubscription(body);
  if (!sub) {
    return Response.json({ error: "بيانات الاشتراك غير صالحة" }, { status: 400 });
  }
  await db.pushSubscription.upsert({
    where: { endpoint: sub.endpoint },
    create: { ...sub, userId: u?.id || null },
    update: { p256dh: sub.p256dh, auth: sub.auth, userId: u?.id || null },
  });
  return Response.json({ ok: true });
});

export const DELETE = guard(async (req) => {
  const body = await req.json().catch(() => null);
  const endpoint = typeof body?.endpoint === "string" ? body.endpoint.trim() : "";
  if (!endpoint) return Response.json({ ok: true });
  await db.pushSubscription.deleteMany({ where: { endpoint } }).catch(() => {});
  return Response.json({ ok: true });
});
