import { db } from "@/lib/db";
import { guard } from "@/lib/auth";

export const dynamic = "force-dynamic";

export const GET = guard(async () => {
  const rows = await db.anime.findMany({
    where: { hidden: false },
    select: {
      id: true,
      title: true,
      orig: true,
      description: true,
      category: true,
      type: true,
      status: true,
      year: true,
      cover: true,
      _count: { select: { episodes: true, favorites: true } },
      ratings: { select: { value: true } },
    },
    take: 150,
  });

  const items = rows.map((a) => {
    const avg = a.ratings.length
      ? Number((a.ratings.reduce((s, r) => s + r.value, 0) / a.ratings.length).toFixed(1))
      : 0;
    return {
      id: a.id,
      title: a.title,
      orig: a.orig,
      description: a.description ? a.description.slice(0, 140) : "",
      category: a.category,
      type: a.type,
      status: a.status,
      year: a.year,
      cover: a.cover || "",
      epCount: a._count?.episodes || 0,
      favCount: a._count?.favorites || 0,
      rating: avg,
    };
  });

  return Response.json({ items });
});
