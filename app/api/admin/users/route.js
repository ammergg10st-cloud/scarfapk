import { db } from "@/lib/db";
import { needAdmin, guard } from "@/lib/auth";
export const GET = guard(async () => {
  await needAdmin();
  return Response.json(await db.user.findMany({ orderBy: { createdAt: "desc" }, select: { id: true, email: true, name: true, role: true, banned: true, banReason: true, tier: true, premiumUntil: true } }));
});
export const PATCH = guard(async (req) => {
  const me = await needAdmin();
  const b = await req.json();
  const u = await db.user.findUnique({ where: { id: b.id } });
  if (!u) return Response.json({ error: "غير موجود" }, { status: 404 });
  const d = {};
  if ("banned" in b && u.id !== me.id) { d.banned = !!b.banned; d.banReason = b.banReason || ""; }
  if (b.days) { const base = u.premiumUntil && u.premiumUntil > new Date() ? u.premiumUntil : new Date(); d.premiumUntil = new Date(+base + b.days * 864e5); d.tier = +b.tier || u.tier || 1; }
  if (b.clearPremium) { d.tier = 0; d.premiumUntil = null; }
  return Response.json(await db.user.update({ where: { id: b.id }, data: d }));
});
export const DELETE = guard(async (req) => {
  const me = await needAdmin();
  const id = new URL(req.url).searchParams.get("id");
  if (id === me.id) return Response.json({ error: "لا يمكن حذف نفسك" }, { status: 400 });
  await db.user.delete({ where: { id } });
  return Response.json({ ok: true });
});
