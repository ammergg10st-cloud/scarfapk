import { db } from "@/lib/db";
import { hash, setSession, isAllowedAdminEmail, ROLES, guard } from "@/lib/auth";
import { buildOtpEmail, generateOtp, hashOtp, isMailConfigured, sendMail } from "@/lib/mail.mjs";

function originUrl() {
  const o =
    process.env.NEXT_PUBLIC_SITE_URL ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "");
  return o.replace(/\/$/, "");
}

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
  const passHash = await hash(password);

  if (isMailConfigured()) {
    const code = generateOtp();
    const cleanOrigin = originUrl();
    const verifyUrl = cleanOrigin ? `${cleanOrigin}/verify-card?email=${encodeURIComponent(em)}` : "";
    const iconUrl = cleanOrigin ? `${cleanOrigin}/icons/icon-192.png` : "";

    const sent = await sendMail({ to: em, ...buildOtpEmail({ name: cleanName, code, verifyUrl, iconUrl }) }).catch((e) => ({
      ok: false,
      error: e?.message || "mail error",
    }));

    if (sent.ok) {
      await db.user.create({
        data: {
          email: em,
          name: cleanName,
          passHash,
          role,
          emailVerified: false,
          verifyCode: hashOtp(code),
          verifyExpires: new Date(Date.now() + 15 * 60000),
        },
      });
      return Response.json({ ok: true, needsVerify: true, email: em });
    }

    // Never lock out new users if Resend sandbox or SMTP fails — create account & sign them in cleanly
    console.error("signup otp mail failed:", sent.error);
    const u = await db.user.create({
      data: {
        email: em,
        name: cleanName,
        passHash,
        role,
        emailVerified: false,
      },
    });
    await setSession(u.id);
    return Response.json({ ok: true, needsVerify: false, mailWarning: true });
  }

  const u = await db.user.create({
    data: {
      email: em,
      name: cleanName,
      passHash,
      role,
      emailVerified: false,
    },
  });
  await setSession(u.id);
  return Response.json({ ok: true, needsVerify: false, mailConfigured: false });
});
