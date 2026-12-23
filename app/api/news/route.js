import { db } from "@/lib/db";
import { getUser, can, needPerm, guard } from "@/lib/auth";
import { notifyNewContent } from "@/lib/notify";

export const GET = guard(async () => {
  const manage = can(await getUser(), "news:manage");
  return Response.json(await db.news.findMany({ where: manage ? {} : { hidden: false }, orderBy: { createdAt: "desc" }, take: 50 }));
});

export const POST = guard(async (req) => {
  await needPerm("news:manage");
  const { text } = await req.json();
  if (!text?.trim()) return Response.json({ error: "اكتب الخبر" }, { status: 400 });
  const item = await db.news.create({ data: { text: text.trim().slice(0, 1000) } });
  await notifyNewContent({ title: "خبر جديد من إدارة Scarf", body: item.text.slice(0, 160), link: "/news", kind: "news" });
  return Response.json(item);
});

export const PATCH = guard(async (req) => {
  await needPerm("news:manage");
  const b = await req.json();
  const d = {};
  if (typeof b.text === "string" && b.text.trim()) d.text = b.text.trim().slice(0, 1000);
  if ("hidden" in b) d.hidden = !!b.hidden;
  return Response.json(await db.news.update({ where: { id: b.id }, data: d }));
});

export const DELETE = guard(async (req) => {
  await needPerm("news:manage");
  await db.news.delete({ where: { id: new URL(req.url).searchParams.get("id") } });
  return Response.json({ ok: true });
});
