import { db } from "@/lib/db";
import { verify, setSession, guard } from "@/lib/auth";
const tries = new Map();
export const POST = guard(async (req) => {
  const { email, password } = await req.json();
  const em = String(email || "").trim().toLowerCase(), k = em + (req.headers.get("x-forwarded-for") || "");
  const t = tries.get(k) || { n: 0, until: 0 };
  if (t.until > Date.now()) return Response.json({ error: "محاولات كثيرة، حاول بعد قليل" }, { status: 429 });
  const u = await db.user.findUnique({ where: { email: em } });
  if (!u || !(await verify(String(password || ""), u.passHash))) {
    t.n++; if (t.n >= 5) { t.until = Date.now() + 15 * 60000; t.n = 0; }
    tries.set(k, t);
    return Response.json({ error: "البريد أو كلمة المرور غير صحيحة" }, { status: 401 });
  }
  if (u.banned) return Response.json({ error: "الحساب محظور: " + (u.banReason || "") }, { status: 403 });
  tries.delete(k);
  await setSession(u.id);
  return Response.json({ ok: true });
});
