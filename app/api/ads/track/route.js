import { db } from "@/lib/db";
import { needUser, guard } from "@/lib/auth";
export const POST = guard(async (req) => {
  const u = await needUser();
  const { adId, type } = await req.json();
  const k = { adId_userId: { adId, userId: u.id } };
  await db.adStat.upsert({ where: k, update: type === "click" ? { clicks: { increment: 1 } } : {}, create: { adId, userId: u.id, clicks: type === "click" ? 1 : 0 } });
  return Response.json({ ok: true });
});
