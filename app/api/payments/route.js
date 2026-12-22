import { db } from "@/lib/db";
import { needUser, needAdmin, guard } from "@/lib/auth";
export const POST = guard(async (req) => {
  const u = await needUser();
  const b = await req.json();
  const phone = String(b.phone || "").replace(/[\s+\-]/g, "");
  if (!/^\d{11,12}$/.test(phone)) return Response.json({ error: "رقم الهاتف لازم يكون 11 أو 12 رقم" }, { status: 400 });
  if (!b.ref?.trim()) return Response.json({ error: "اكتب رقم العملية" }, { status: 400 });
  const premium = b.kind === "premium";
  if (premium && ![10, 20, 30].includes(+b.plan)) return Response.json({ error: "باقة غير صحيحة" }, { status: 400 });
  const amount = premium ? +b.plan : +b.amount;
  if (!(amount > 0)) return Response.json({ error: "اكتب المبلغ" }, { status: 400 });
  const p = await db.payment.create({ data: { userId: u.id, kind: premium ? "premium" : "donation", plan: premium ? +b.plan : 0, amount, phone, ref: b.ref.trim().slice(0, 60), receipt: typeof b.receipt === "string" && b.receipt.startsWith(process.env.R2_PUBLIC_URL || "~") ? b.receipt : "" } });
  return Response.json({ ok: true, id: p.id });
});
export const GET = guard(async () => {
  await needAdmin();
  return Response.json(await db.payment.findMany({ orderBy: { createdAt: "desc" }, take: 100, include: { user: { select: { name: true, email: true } } } }));
});
export const PATCH = guard(async (req) => {
  await needAdmin();
  const { id, action } = await req.json();
  const p = await db.payment.findUnique({ where: { id }, include: { user: true } });
  if (!p || p.status !== "pending") return Response.json({ error: "غير متاح" }, { status: 400 });
  if (action === "approve" && p.kind === "premium") {
    const base = p.user.premiumUntil && p.user.premiumUntil > new Date() ? p.user.premiumUntil : new Date();
    const days = p.plan === 10 ? 15 : 30;
    await db.user.update({ where: { id: p.userId }, data: { tier: p.plan / 10, premiumUntil: new Date(+base + days * 864e5) } });
  }
  await db.payment.update({ where: { id }, data: { status: action === "approve" ? "approved" : "rejected" } });
  return Response.json({ ok: true });
});
