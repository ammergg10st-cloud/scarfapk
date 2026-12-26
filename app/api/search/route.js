import { db } from "@/lib/db";
import { guard } from "@/lib/auth";
import { pickDbUrl } from "@/lib/pure.mjs";

export const dynamic = "force-dynamic";

export const GET = guard(async (req) => {
  const q = String(new URL(req.url).searchParams.get("q") || "").trim();
  if (q.length < 1) {
    return Response.json({ anime: [], manga: [], users: [], works: [], tracks: [] });
  }
  const ins = (pickDbUrl(process.env) || "").startsWith("postgres") ? { mode: "insensitive" } : {};

  const [anime, manga, users, works, tracks] = await Promise.all([
    db.anime
      .findMany({
        where: {
          hidden: false,
          OR: [
            { title: { contains: q, ...ins } },
            { orig: { contains: q, ...ins } },
            { category: { contains: q, ...ins } },
          ],
        },
        take: 6,
        select: { id: true, title: true, orig: true, category: true, cover: true, status: true, type: true },
      })
      .catch(() => []),
    db.manga
      .findMany({
        where: {
          hidden: false,
          OR: [
            { title: { contains: q, ...ins } },
            { orig: { contains: q, ...ins } },
            { category: { contains: q, ...ins } },
          ],
        },
        take: 5,
        select: { id: true, title: true, category: true, cover: true, status: true },
      })
      .catch(() => []),
    db.user
      .findMany({
        where: {
          banned: false,
          OR: [
            { name: { contains: q, ...ins } },
            { adminTitle: { contains: q, ...ins } },
          ],
        },
        take: 5,
        select: { id: true, name: true, photo: true, role: true, adminTitle: true, tier: true, premiumUntil: true },
      })
      .catch(() => []),
    db.work
      .findMany({
        where: {
          hidden: false,
          OR: [
            { title: { contains: q, ...ins } },
            { description: { contains: q, ...ins } },
            { kind: { contains: q, ...ins } },
          ],
        },
        take: 5,
        select: {
          id: true,
          title: true,
          kind: true,
          image: true,
          mediaMime: true,
          mediaName: true,
          hasChunks: true,
          user: { select: { name: true } },
        },
      })
      .catch(() => []),
    db.track
      .findMany({
        where: {
          hidden: false,
          OR: [
            { title: { contains: q, ...ins } },
            { artist: { contains: q, ...ins } },
            { album: { contains: q, ...ins } },
          ],
        },
        take: 5,
        select: { id: true, title: true, artist: true, cover: true, album: true },
      })
      .catch(() => []),
  ]);

  return Response.json({ anime, manga, users, works, tracks });
});
