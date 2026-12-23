import { db } from "@/lib/db";
import { getUser, can, needPerm, guard } from "@/lib/auth";
import { notifyNewContent } from "@/lib/notify";
import { logActivity } from "@/lib/activity";

export const GET = guard(async () => {
  const manage = can(await getUser(), "news:manage");
  return Response.json(await db.news.findMany({ where: manage ? {} : { hidden: false }, orderBy: { createdAt: "desc" }, take: 50 }));
});

export const POST = guard(async (req) => {
  const me = await needPerm("news:manage");
  const { text } = await req.json();
  if (!text?.trim()) return Response.json({ error: "اكتب الخبر" }, { status: 400 });
  const item = await db.news.create({ data: { text: text.trim().slice(0, 1000) } });
  await notifyNewContent({ title: "خبر جديد من إدارة Scarf", body: item.text.slice(0, 160), link: "/news", kind: "news" });
  await logActivity({ user: me, action: "create", entityType: "news", entityId: item.id, title: item.text.slice(0, 80) });
  return Response.json(item);
});

export const PATCH = guard(async (req) => {
  const me = await needPerm("news:manage");
  const b = await req.json();
  const d = {};
  if (typeof b.text === "string" && b.text.trim()) d.text = b.text.trim().slice(0, 1000);
  if ("hidden" in b) d.hidden = !!b.hidden;
  const item = await db.news.update({ where: { id: b.id }, data: d });
  await logActivity({ user: me, action: "hidden" in b && Object.keys(d).length === 1 ? (b.hidden ? "hide" : "show") : "update", entityType: "news", entityId: item.id, title: item.text.slice(0, 80) });
  return Response.json(item);
});

export const DELETE = guard(async (req) => {
  const me = await needPerm("news:manage");
  const id = new URL(req.url).searchParams.get("id");
  const cur = await db.news.findUnique({ where: { id }, select: { text: true } });
  await db.news.delete({ where: { id } });
  await logActivity({ user: me, action: "delete", entityType: "news", entityId: id || "", title: (cur?.text || id || "").slice(0, 80) });
  return Response.json({ ok: true });
});
