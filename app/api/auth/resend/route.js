import { db } from "@/lib/db";
import { guard } from "@/lib/auth";
import { buildOtpEmail, generateOtp, hashOtp, isMailConfigured, sendMail } from "@/lib/mail.mjs";

const cooldowns = new Map();

function originUrl() {
  const o =
    process.env.NEXT_PUBLIC_SITE_URL ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "");
  return o.replace(/\/$/, "");
}

export const POST = guard(async (req) => {
  if (!isMailConfigured()) {
    return Response.json({ error: "خدمة البريد غير مفعّلة بعد (أضف GMAIL_USER و GMAIL_APP_PASSWORD في Vercel)" }, { status: 503 });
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
  const cleanOrigin = originUrl();
  const verifyUrl = cleanOrigin ? `${cleanOrigin}/verify-card?email=${encodeURIComponent(em)}` : "";
  const iconUrl = cleanOrigin ? `${cleanOrigin}/icons/icon-192.png` : "";

  const sent = await sendMail({ to: em, ...buildOtpEmail({ name: u.name, code, verifyUrl, iconUrl }) }).catch((e) => ({
    ok: false,
    error: e?.message || "mail error",
  }));
  if (!sent.ok) {
    console.error("resend otp failed", sent.error);
    const msg = sent.sandboxBlocked
      ? "مفتاح Resend الحالي تجريبي ويرسل لصاحب الحساب فقط — أضف GMAIL_USER و GMAIL_APP_PASSWORD في Vercel ليرسل لكل الإيميلات مجانًا."
      : "تعذر إرسال الرمز، راجع إعدادات البريد (GMAIL_USER / GMAIL_APP_PASSWORD).";
    return Response.json({ error: msg }, { status: 502 });
  }

  await db.user.update({
    where: { id: u.id },
    data: { verifyCode: hashOtp(code), verifyExpires: new Date(Date.now() + 15 * 60000) },
  });
  cooldowns.set(em, Date.now());
  return Response.json({ ok: true });
});
