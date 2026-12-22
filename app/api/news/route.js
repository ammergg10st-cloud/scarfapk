import { db } from "@/lib/db";
import { needPerm, guard } from "@/lib/auth";
export const GET = guard(async () => Response.json(await db.news.findMany({ orderBy: { createdAt: "desc" }, take: 50 })));
export const POST = guard(async (req) => {
  await needPerm("news:manage");
  const { text } = await req.json();
  if (!text?.trim()) return Response.json({ error: "اكتب الخبر" }, { status: 400 });
  return Response.json(await db.news.create({ data: { text: text.trim().slice(0, 1000) } }));
});
export const DELETE = guard(async (req) => {
  await needPerm("news:manage");
  await db.news.delete({ where: { id: new URL(req.url).searchParams.get("id") } });
  return Response.json({ ok: true });
});
