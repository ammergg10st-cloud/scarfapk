import { db } from "@/lib/db";
import { hash, setSession, isAllowedAdminEmail, ROLES, guard } from "@/lib/auth";
import { buildOtpEmail, generateOtp, hashOtp, isMailConfigured, sendMail } from "@/lib/mail.mjs";

export const POST = guard(async (req) => {
  const { name, email, password } = await req.json();
  const em = String(email || "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(em)) return Response.json({ error: "بريد غير صالح" }, { status: 400 });
  if (!name?.trim()) return Response.json({ error: "اكتب الاسم" }, { status: 400 });
  if (!password || password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    return Response.json({ error: "كلمة المرور: 8 أحرف على الأقل مع حروف وأرقام" }, { status: 400 });
  }
  if (await db.user.findUnique({ where: { email: em } })) {
    return Response.json({ error: "البريد مسجّل من قبل" }, { status: 409 });
  }

  const role = isAllowedAdminEmail(em) ? ROLES.ADMIN : ROLES.USER;
  const cleanName = name.trim().slice(0, 60);

  if (isMailConfigured()) {
    const code = generateOtp();
    const u = await db.user.create({
      data: {
        email: em,
        name: cleanName,
        passHash: await hash(password),
        role,
        emailVerified: false,
        verifyCode: hashOtp(code),
        verifyExpires: new Date(Date.now() + 15 * 60000),
      },
    });
    const origin = process.env.NEXT_PUBLIC_SITE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "");
    const cleanOrigin = origin.replace(/\/$/, "");
    const verifyUrl = cleanOrigin ? `${cleanOrigin}/verify-card?email=${encodeURIComponent(em)}` : "";
    const iconUrl = cleanOrigin ? `${cleanOrigin}/icons/icon-192.png` : "";
    const sent = await sendMail({ to: em, ...buildOtpEmail({ name: u.name, code, verifyUrl, iconUrl }) });
    if (!sent.ok) {
      console.error("signup otp mail failed", sent.error);
      return Response.json({ error: "تعذر إرسال رمز التأكيد إلى البريد، تأكد من صحة البريد وإعداد RESEND_API_KEY" }, { status: 502 });
    }
    return Response.json({ ok: true, needsVerify: true, email: em });
  }

  // Fallback when RESEND_API_KEY is not configured yet so users are not locked out
  const u = await db.user.create({
    data: {
      email: em,
      name: cleanName,
      passHash: await hash(password),
      role,
      emailVerified: false,
    },
  });
  await setSession(u.id);
  return Response.json({ ok: true, needsVerify: false, mailConfigured: false });
});
