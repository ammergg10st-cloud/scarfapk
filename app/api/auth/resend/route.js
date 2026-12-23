import { db } from "@/lib/db";
import { guard } from "@/lib/auth";
import { buildOtpEmail, generateOtp, hashOtp, isMailConfigured, sendMail } from "@/lib/mail.mjs";

const cooldowns = new Map();

export const POST = guard(async (req) => {
  if (!isMailConfigured()) {
    return Response.json({ error: "خدمة البريد غير مفعّلة بعد (أضف RESEND_API_KEY في Vercel)" }, { status: 503 });
  }
  const { email } = await req.json();
  const em = String(email || "").trim().toLowerCase();
  if (!em) return Response.json({ error: "أدخل البريد الإلكتروني" }, { status: 400 });

  const last = cooldowns.get(em) || 0;
  if (Date.now() - last < 60000) {
    return Response.json({ error: "انتظر دقيقة قبل إعادة إرسال الرمز" }, { status: 429 });
  }

  const u = await db.user.findUnique({ where: { email: em } });
  if (!u || u.emailVerified) return Response.json({ ok: true });

  const code = generateOtp();
  await db.user.update({
    where: { id: u.id },
    data: { verifyCode: hashOtp(code), verifyExpires: new Date(Date.now() + 15 * 60000) },
  });
  const sent = await sendMail({ to: em, ...buildOtpEmail({ name: u.name, code }) });
  if (!sent.ok) {
    console.error("resend otp failed", sent.error);
    return Response.json({ error: "تعذر إرسال الرمز، حاول بعد قليل" }, { status: 502 });
  }
  cooldowns.set(em, Date.now());
  return Response.json({ ok: true });
});
