import { db } from "@/lib/db";
import { getUser, isAdmin, needUser, guard } from "@/lib/auth";
import { checkAndExpirePremium } from "@/lib/notify";

export const GET = guard(async () => {
  await checkAndExpirePremium();
  const u = await getUser();
  const admin = isAdmin(u);
  const where = u
    ? { OR: [{ userId: null }, { userId: u.id }] }
    : { userId: null };
  const raw = await db.notification.findMany({
    where,
    orderBy: { createdAt: "desc" },
    take: 40,
  });

  // Detect deleted / hidden items (including music tracks)
  const items = [];
  for (const n of raw) {
    let removed = !!n.removed;
    if (!removed && typeof n.link === "string") {
      if (n.link.startsWith("/anime/")) {
        const id = n.link.slice(7).split(/[?#]/)[0];
        const ok = await db.anime.findUnique({ where: { id }, select: { id: true, hidden: true } }).catch(() => null);
        if (!ok || ok.hidden) removed = true;
      } else if (n.link.startsWith("/watch/")) {
        const id = n.link.slice(7).split(/[?#]/)[0];
        const ok = await db.episode.findUnique({ where: { id }, select: { id: true, hidden: true } }).catch(() => null);
        if (!ok || ok.hidden) removed = true;
      } else if (n.link.startsWith("/manga/")) {
        const id = n.link.slice(7).split(/[?#]/)[0];
        const ok = await db.manga.findUnique({ where: { id }, select: { id: true, hidden: true } }).catch(() => null);
        if (!ok || ok.hidden) removed = true;
      } else if (n.link.startsWith("/music/")) {
        const rest = n.link.slice(7).split(/[?#]/)[0];
        if (rest && !rest.startsWith("album/")) {
          const ok = await db.track.findUnique({ where: { id: rest }, select: { id: true, hidden: true } }).catch(() => null);
          if (!ok || ok.hidden) removed = true;
        }
      } else if (n.link.startsWith("/work/")) {
        const id = n.link.slice(6).split(/[?#]/)[0];
        const ok = await db.work.findUnique({ where: { id }, select: { id: true, hidden: true } }).catch(() => null);
        if (!ok || ok.hidden) removed = true;
      } else if (n.link.startsWith("/u/")) {
        const id = n.link.slice(3).split(/[?#]/)[0];
        const ok = await db.user.findUnique({ where: { id }, select: { id: true, banned: true } }).catch(() => null);
        if (!ok || ok.banned) removed = true;
      }
    }

    // Deleted, hidden, and admin-only alerts MUST only be visible to Super Admins
    if (!admin && (removed || n.kind === "sub_admin")) {
      continue;
    }

    items.push({ ...n, removed });
    if (items.length >= 25) break;
  }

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
