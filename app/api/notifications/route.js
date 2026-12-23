import { db } from "@/lib/db";
import { getUser, needUser, guard } from "@/lib/auth";

export const GET = guard(async () => {
  const u = await getUser();
  const items = await db.notification.findMany({
    orderBy: { createdAt: "desc" },
    take: 25,
  });
  const since = u?.lastNotifSeenAt ? new Date(u.lastNotifSeenAt).getTime() : 0;
  const unread = u ? items.filter((n) => new Date(n.createdAt).getTime() > since).length : 0;
  return Response.json({ items, unread });
});

export const POST = guard(async () => {
  const u = await needUser();
  await db.user.update({
    where: { id: u.id },
    data: { lastNotifSeenAt: new Date() },
  });
  return Response.json({ ok: true });
});
