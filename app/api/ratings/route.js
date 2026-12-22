import { db } from "@/lib/db";
import { needUser, guard } from "@/lib/auth";
export const POST = guard(async (req) => {
  const u = await needUser();
  const { animeId, value } = await req.json();
  const v = Math.min(5, Math.max(1, Math.round(+value)));
  await db.rating.upsert({ where: { userId_animeId: { userId: u.id, animeId } }, update: { value: v }, create: { userId: u.id, animeId, value: v } });
  return Response.json({ ok: true });
});
