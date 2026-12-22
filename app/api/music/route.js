import { db } from "@/lib/db";
import { needPerm, guard } from "@/lib/auth";
export const GET = guard(async () => Response.json(await db.track.findMany({ orderBy: { createdAt: "asc" } })));
export const POST = guard(async (req) => {
  await needPerm("music:manage");
  const b = await req.json();
  if (!b.title?.trim() || !b.url) return Response.json({ error: "بيانات ناقصة" }, { status: 400 });
  return Response.json(await db.track.create({ data: { title: b.title.trim(), artist: b.artist || "", url: b.url } }));
});
export const DELETE = guard(async (req) => {
  await needPerm("music:manage");
  await db.track.delete({ where: { id: new URL(req.url).searchParams.get("id") } });
  return Response.json({ ok: true });
});
