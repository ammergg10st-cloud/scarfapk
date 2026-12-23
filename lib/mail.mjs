import crypto from "node:crypto";

export const isMailConfigured = (env = process.env) => Boolean(String(env.RESEND_API_KEY || "").trim());

export function generateOtp() {
  return String(crypto.randomInt(100000, 1000000));
}

export function hashOtp(code) {
  return crypto.createHash("sha256").update(String(code || "").trim()).digest("hex");
}

function escapeHtml(s) {
  return String(s || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function wrapCard(content) {
  return `<!doctype html><html lang="ar" dir="rtl"><body style="margin:0;padding:24px;background:#0f0512;font-family:Tahoma,'Segoe UI',Arial,sans-serif;color:#ffffff">
  <div style="max-width:520px;margin:0 auto;background:#1b0a1f;border:1px solid #4d1d45;border-radius:18px;padding:26px;text-align:center">
    <div style="font-size:24px;font-weight:700;color:#ff4d86;margin-bottom:6px">Scarf Studio</div>
    ${content}
    <p style="margin:20px 0 0;font-size:12px;color:#c9a9cf">أصواتنا .. تحيي عالمك المفضل</p>
  </div></body></html>`;
}

export function buildOtpEmail({ name = "", code }) {
  const safeName = escapeHtml(name || "صديقنا");
  const safeCode = escapeHtml(code);
  return {
    subject: `رمز تأكيد بريدك في Scarf: ${code}`,
    text: `مرحبًا ${name || ""}، رمز تأكيد بريدك الإلكتروني في Scarf هو: ${code} (صالح لمدة 15 دقيقة).`,
    html: wrapCard(`
      <h2 style="margin:8px 0 10px;color:#fff">تأكيد البريد الإلكتروني</h2>
      <p style="margin:0 0 16px;color:#c9a9cf">مرحبًا ${safeName}، استخدم الرمز التالي لتفعيل حسابك في Scarf:</p>
      <div style="display:inline-block;padding:12px 26px;border-radius:12px;background:#0d0412;border:1px solid #e0245e;font-size:32px;font-weight:700;letter-spacing:8px;color:#f8a73e;direction:ltr">${safeCode}</div>
      <p style="margin:16px 0 0;font-size:13px;color:#c9a9cf">الرمز صالح لمدة 15 دقيقة. إذا لم تطلب هذا الرمز فتجاهل الرسالة.</p>
    `),
  };
}

export function buildAlertEmail({ title, body = "", url = "", kindLabel = "جديد في Scarf" }) {
  const safeTitle = escapeHtml(title);
  const safeBody = escapeHtml(body);
  const safeKind = escapeHtml(kindLabel);
  const safeUrl = /^https?:\/\//i.test(url) ? escapeHtml(url) : "";
  return {
    subject: `🔔 ${kindLabel}: ${title}`,
    text: `${kindLabel}: ${title}\n${body}${url ? "\n" + url : ""}`,
    html: wrapCard(`
      <div style="display:inline-block;padding:4px 12px;border-radius:16px;background:#e0245e33;border:1px solid #e0245e;color:#ffd1e0;font-size:12px;margin-bottom:10px">${safeKind}</div>
      <h2 style="margin:6px 0 8px;color:#fff">${safeTitle}</h2>
      ${safeBody ? `<p style="margin:0 0 18px;color:#c9a9cf">${safeBody}</p>` : ""}
      ${safeUrl ? `<a href="${safeUrl}" style="display:inline-block;padding:11px 26px;border-radius:24px;background:linear-gradient(135deg,#ff4d86,#c4174f);color:#fff;text-decoration:none;font-weight:700">شاهد الآن</a>` : ""}
    `),
  };
}

export async function sendMail({ to, bcc, subject, html, text }, env = process.env, fetchImpl = fetch) {
  const apiKey = String(env.RESEND_API_KEY || "").trim();
  if (!apiKey) {
    return { ok: false, configured: false, error: "RESEND_API_KEY is not configured" };
  }
  const from = String(env.MAIL_FROM || "Scarf <onboarding@resend.dev>").trim();
  const payload = { from, subject, html, text };
  if (to) payload.to = Array.isArray(to) ? to : [to];
  if (bcc?.length) {
    if (!payload.to) payload.to = [from.includes("<") ? from.match(/<([^>]+)>/)?.[1] || from : from];
    payload.bcc = bcc;
  }
  const res = await fetchImpl("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const raw = await res.text().catch(() => "");
    const safeErr = raw.split(apiKey).join("***").slice(0, 200);
    return { ok: false, configured: true, error: safeErr || `HTTP ${res.status}` };
  }
  return { ok: true, configured: true };
}
