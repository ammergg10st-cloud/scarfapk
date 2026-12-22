import { db } from "@/lib/db";
import { hash, setSession, isAllowedAdminEmail, ROLES, guard } from "@/lib/auth";
export const POST = guard(async (req) => {
  const { name, email, password } = await req.json();
  const em = String(email || "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(em)) return Response.json({ error: "بريد غير صالح" }, { status: 400 });
  if (!name?.trim()) return Response.json({ error: "اكتب الاسم" }, { status: 400 });
  if (!password || password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password))
    return Response.json({ error: "كلمة المرور: 8 أحرف على الأقل مع حروف وأرقام" }, { status: 400 });
  if (await db.user.findUnique({ where: { email: em } })) return Response.json({ error: "البريد مسجّل من قبل" }, { status: 409 });
  const role = isAllowedAdminEmail(em) ? ROLES.ADMIN : ROLES.USER;
  const u = await db.user.create({ data: { email: em, name: name.trim().slice(0, 60), passHash: await hash(password), role } });
  await setSession(u.id);
  return Response.json({ ok: true });
});
