import { db } from "@/lib/db";
import { setSession, guard } from "@/lib/auth";
import { hashOtp } from "@/lib/mail.mjs";

export const POST = guard(async (req) => {
  const { email, code } = await req.json();
  const em = String(email || "").trim().toLowerCase();
  const cleanCode = String(code || "").replace(/\D/g, "").slice(0, 6);
  if (!em || cleanCode.length !== 6) {
    return Response.json({ error: "أدخل رمز التأكيد المكوّن من 6 أرقام" }, { status: 400 });
  }
  const u = await db.user.findUnique({ where: { email: em } });
  if (!u) return Response.json({ error: "الحساب غير موجود" }, { status: 404 });
  if (u.banned) return Response.json({ error: "الحساب محظور" }, { status: 403 });
  if (u.emailVerified) {
    await setSession(u.id);
    return Response.json({ ok: true });
  }
  if (!u.verifyCode || !u.verifyExpires || u.verifyExpires < new Date()) {
    return Response.json({ error: "انتهت صلاحية الرمز، اضغط إعادة الإرسال" }, { status: 400 });
  }
  if (hashOtp(cleanCode) !== u.verifyCode) {
    return Response.json({ error: "رمز التأكيد غير صحيح" }, { status: 400 });
  }
  await db.user.update({
    where: { id: u.id },
    data: { emailVerified: true, verifyCode: "", verifyExpires: null },
  });
  await setSession(u.id);
  return Response.json({ ok: true });
});
