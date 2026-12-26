import { db } from "@/lib/db";
import { getUser, can, needPerm, guard } from "@/lib/auth";
import { notifyNewContent } from "@/lib/notify";
import { logActivity } from "@/lib/activity";
import { normalizeCategoryInput } from "@/lib/categories.mjs";
export const GET = guard(async () => {
  const adm = can(await getUser(), "anime:read_hidden");
  const list = await db.anime.findMany({ where: adm ? {} : { hidden: false }, orderBy: { createdAt: "desc" }, include: { episodes: { orderBy: [{ season: "asc" }, { num: "asc" }] } } });
  return Response.json(list.map((a) => ({ ...a, episodes: a.episodes.map(({ uploadUrl, ...e }) => e) })));
});
export const POST = guard(async (req) => {
  const me = await needPerm("anime:create");
  const b = await req.json();
  if (!b.title?.trim()) return Response.json({ error: "اكتب الاسم" }, { status: 400 });
  const cat = normalizeCategoryInput(b.category);
  const a = await db.anime.create({ data: { title: b.title.trim(), orig: b.orig || "", seriesGroup: String(b.seriesGroup || "").trim().slice(0, 100), description: b.description || "", year: b.year ? +b.year : null, category: cat, type: b.type || "series", status: b.status || "مستمر", cover: b.cover || "" } });
  await notifyNewContent({ title: a.title, body: `${a.category} • ${a.type === "movie" ? "فيلم" : "مسلسل"} جديد على Scarf`, link: `/anime/${a.id}`, kind: "anime" });
  await logActivity({ user: me, action: "create", entityType: "anime", entityId: a.id, title: a.title, details: `${a.category} • ${a.type === "movie" ? "فيلم" : "مسلسل"}` });
  return Response.json(a);
});
