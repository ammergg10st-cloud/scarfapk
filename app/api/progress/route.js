import { db } from "@/lib/db";
import { needUser, guard } from "@/lib/auth";
export const POST = guard(async (req) => {
  const u = await needUser();
  const { episodeId, time, duration } = await req.json();
  await db.progress.upsert({ where: { userId_episodeId: { userId: u.id, episodeId } }, update: { time, duration }, create: { userId: u.id, episodeId, time, duration } });
  return Response.json({ ok: true });
});
