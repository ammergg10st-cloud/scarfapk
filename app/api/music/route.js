import { db } from "@/lib/db";
import { getUser, can, needPerm, guard } from "@/lib/auth";

export const GET = guard(async () => {
  const manage = can(await getUser(), "music:manage");
  return Response.json(await db.track.findMany({ where: manage ? {} : { hidden: false }, orderBy: { createdAt: "asc" } }));
});

export const POST = guard(async (req) => {
  await needPerm("music:manage");
  const b = await req.json();
  if (!b.title?.trim() || !b.url) return Response.json({ error: "بيانات ناقصة" }, { status: 400 });
  return Response.json(await db.track.create({ data: { title: b.title.trim(), artist: b.artist || "", url: b.url } }));
});

export const PATCH = guard(async (req) => {
  await needPerm("music:manage");
  const b = await req.json();
  const d = {};
  if (typeof b.title === "string" && b.title.trim()) d.title = b.title.trim().slice(0, 120);
  if (typeof b.artist === "string") d.artist = b.artist.trim().slice(0, 120);
  if (typeof b.url === "string" && /^https?:\/\//i.test(b.url.trim())) d.url = b.url.trim();
  if ("hidden" in b) d.hidden = !!b.hidden;
  return Response.json(await db.track.update({ where: { id: b.id }, data: d }));
});

export const DELETE = guard(async (req) => {
  await needPerm("music:manage");
  await db.track.delete({ where: { id: new URL(req.url).searchParams.get("id") } });
  return Response.json({ ok: true });
});
