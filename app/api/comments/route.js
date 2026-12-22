import { db } from "@/lib/db";
import { needUser, isAdmin, guard } from "@/lib/auth";
export const POST = guard(async (req) => {
  const u = await needUser();
  const { animeId, text } = await req.json();
  if (!text?.trim()) return Response.json({ error: "اكتب تعليقك" }, { status: 400 });
  return Response.json(await db.comment.create({ data: { animeId, userId: u.id, text: text.trim().slice(0, 300) } }));
});
export const DELETE = guard(async (req) => {
  const u = await needUser();
  const id = new URL(req.url).searchParams.get("id");
  const c = await db.comment.findUnique({ where: { id } });
  if (!c || (c.userId !== u.id && !isAdmin(u))) return Response.json({ error: "غير مسموح" }, { status: 403 });
  await db.comment.delete({ where: { id } });
  return Response.json({ ok: true });
});
