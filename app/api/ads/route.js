import { db } from "@/lib/db";
import { needAdmin, guard } from "@/lib/auth";
import { logActivity } from "@/lib/activity";
export const GET = guard(async () => {
  await needAdmin();
  const L = await db.ad.findMany({ orderBy: { createdAt: "desc" }, include: { stats: true } });
  return Response.json(L.map((a) => ({ ...a, views: a.stats.length, clicks: a.stats.reduce((n, s) => n + s.clicks, 0), stats: undefined })));
});
export const POST = guard(async (req) => {
  const me = await needAdmin();
  const b = await req.json();
  if (!b.title?.trim() || !/^https:\/\//.test(b.url || "")) return Response.json({ error: "اكتب النص ورابطًا يبدأ بـ https://" }, { status: 400 });
  const ad = await db.ad.create({ data: { title: b.title.trim(), url: b.url, img: b.img || "", slot: ["home", "side", "player"].includes(b.slot) ? b.slot : "home" } });
  await logActivity({ user: me, action: "create", entityType: "ad", entityId: ad.id, title: ad.title, details: ad.slot });
  return Response.json(ad);
});
export const PATCH = guard(async (req) => {
  const me = await needAdmin();
  const b = await req.json();
  const d = {};
  if ("active" in b) d.active = !!b.active;
  if (typeof b.title === "string" && b.title.trim()) d.title = b.title.trim().slice(0, 200);
  if (typeof b.url === "string" && /^https:\/\//.test(b.url.trim())) d.url = b.url.trim();
  if (["home", "side", "player"].includes(b.slot)) d.slot = b.slot;
  if (typeof b.img === "string") d.img = b.img;
  const ad = await db.ad.update({ where: { id: b.id }, data: d });
  await logActivity({ user: me, action: "active" in b && Object.keys(d).length === 1 ? (b.active ? "show" : "hide") : "update", entityType: "ad", entityId: ad.id, title: ad.title });
  return Response.json(ad);
});
export const DELETE = guard(async (req) => {
  const me = await needAdmin();
  const id = new URL(req.url).searchParams.get("id");
  const cur = await db.ad.findUnique({ where: { id }, select: { title: true } });
  await db.ad.delete({ where: { id } });
  await logActivity({ user: me, action: "delete", entityType: "ad", entityId: id || "", title: cur?.title || id || "" });
  return Response.json({ ok: true });
});
