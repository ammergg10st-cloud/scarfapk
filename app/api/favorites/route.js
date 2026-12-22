import { db } from "@/lib/db";
import { needUser, guard } from "@/lib/auth";
export const POST = guard(async (req) => {
  const u = await needUser();
  const { animeId } = await req.json();
  const k = { userId_animeId: { userId: u.id, animeId } };
  const had = await db.favorite.findUnique({ where: k });
  if (had) await db.favorite.delete({ where: k }); else await db.favorite.create({ data: { userId: u.id, animeId } });
  return Response.json({ fav: !had });
});
