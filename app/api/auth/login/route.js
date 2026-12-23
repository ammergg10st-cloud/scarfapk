import { db } from "@/lib/db";
import { verify, setSession, isAllowedAdminEmail, guard } from "@/lib/auth";
import { buildOtpEmail, generateOtp, hashOtp, isMailConfigured, sendMail } from "@/lib/mail.mjs";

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

  // Never lock out super admins if email verification is turned on later
  if (!u.emailVerified && isMailConfigured() && !isAllowedAdminEmail(em)) {
    if (!u.verifyExpires || u.verifyExpires < new Date()) {
      const code = generateOtp();
      await db.user.update({
        where: { id: u.id },
        data: { verifyCode: hashOtp(code), verifyExpires: new Date(Date.now() + 15 * 60000) },
      });
      await sendMail({ to: em, ...buildOtpEmail({ name: u.name, code }) }).catch(() => {});
    }
    return Response.json({ error: "يرجى تأكيد بريدك الإلكتروني أولًا — أدخل رمز التحقق", needsVerify: true, email: em }, { status: 403 });
  }

  tries.delete(k);
  await setSession(u.id);
  return Response.json({ ok: true });
});
