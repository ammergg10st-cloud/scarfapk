import { db } from "@/lib/db";
import { needAdmin, guard } from "@/lib/auth";
export const GET = guard(async () => {
  await needAdmin();
  const L = await db.ad.findMany({ orderBy: { createdAt: "desc" }, include: { stats: true } });
  return Response.json(L.map((a) => ({ ...a, views: a.stats.length, clicks: a.stats.reduce((n, s) => n + s.clicks, 0), stats: undefined })));
});
export const POST = guard(async (req) => {
  await needAdmin();
  const b = await req.json();
  if (!b.title?.trim() || !/^https:\/\//.test(b.url || "")) return Response.json({ error: "اكتب النص ورابطًا يبدأ بـ https://" }, { status: 400 });
  return Response.json(await db.ad.create({ data: { title: b.title.trim(), url: b.url, img: b.img || "", slot: ["home", "side", "player"].includes(b.slot) ? b.slot : "home" } }));
});
export const PATCH = guard(async (req) => {
  await needAdmin();
  const { id, active } = await req.json();
  return Response.json(await db.ad.update({ where: { id }, data: { active: !!active } }));
});
export const DELETE = guard(async (req) => {
  await needAdmin();
  await db.ad.delete({ where: { id: new URL(req.url).searchParams.get("id") } });
  return Response.json({ ok: true });
});
