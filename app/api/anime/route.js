import { db } from "@/lib/db";
import { getUser, isAdmin, needAdmin, guard } from "@/lib/auth";
export const GET = guard(async () => {
  const adm = isAdmin(await getUser());
  const list = await db.anime.findMany({ where: adm ? {} : { hidden: false }, orderBy: { createdAt: "desc" }, include: { episodes: { orderBy: [{ season: "asc" }, { num: "asc" }] } } });
  return Response.json(list.map((a) => ({ ...a, episodes: a.episodes.map(({ uploadUrl, ...e }) => e) })));
});
export const POST = guard(async (req) => {
  await needAdmin();
  const b = await req.json();
  if (!b.title?.trim()) return Response.json({ error: "اكتب الاسم" }, { status: 400 });
  const a = await db.anime.create({ data: { title: b.title.trim(), orig: b.orig || "", description: b.description || "", year: b.year ? +b.year : null, category: b.category || "أكشن", type: b.type || "series", status: b.status || "مستمر", cover: b.cover || "" } });
  return Response.json(a);
});
