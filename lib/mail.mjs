import crypto from "node:crypto";
import { createTransport } from "nodemailer";

export function isGmailConfigured(env = process.env) {
  return Boolean(String(env.GMAIL_USER || "").trim() && String(env.GMAIL_APP_PASSWORD || "").trim());
}

export function isResendConfigured(env = process.env) {
  return Boolean(String(env.RESEND_API_KEY || "").trim());
}

export const isMailConfigured = (env = process.env) => isGmailConfigured(env) || isResendConfigured(env);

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

function wrapCard(content, iconUrl = "") {
  const logoHtml = /^https?:\/\//i.test(iconUrl)
    ? `<img src="${escapeHtml(iconUrl)}" width="64" height="64" alt="Scarf" style="border-radius:16px;border:2px solid #00e5ff;display:block;margin:0 auto 10px" />`
    : `<div style="display:inline-block;padding:6px 16px;border-radius:999px;background:linear-gradient(135deg,#00e5ff,#7b2cff,#ff2e93);color:#fff;font-weight:700;font-size:13px;letter-spacing:1px;margin-bottom:10px">✦ SCARF STUDIO ✦</div>`;
  return `<!doctype html><html lang="ar" dir="rtl"><body style="margin:0;padding:24px 12px;background:#07071a;font-family:Tahoma,'Segoe UI',Arial,sans-serif;color:#f7f8ff">
  <div style="max-width:520px;margin:0 auto;background:linear-gradient(160deg,#151240,#0c0b24);border:1px solid #00e5ff;border-radius:22px;padding:28px 22px;text-align:center;box-shadow:0 12px 40px rgba(0,229,255,0.18)">
    ${logoHtml}
    ${content}
    <div style="margin:22px 0 0;padding-top:14px;border-top:1px solid #312a78;font-size:12px;color:#b9b3e6">
      أصواتنا .. تحيي عالمك المفضل • <span style="color:#00e5ff">Scarf Anime Dubbing Studio</span>
    </div>
  </div></body></html>`;
}

export function buildOtpEmail({ name = "", code, verifyUrl = "", iconUrl = "" }) {
  const safeName = escapeHtml(name || "صديقنا");
  const safeCode = escapeHtml(code);
  const safeVerifyUrl = /^https?:\/\//i.test(verifyUrl) ? escapeHtml(verifyUrl) : "";
  return {
    subject: `✨ بطاقة كود التفعيل السرية في Scarf — ${code}`,
    text: `مرحبًا ${name || ""}، رمز تفعيل حسابك في Scarf هو: ${code} (صالح لمدة 15 دقيقة).${verifyUrl ? "\nاخربش بطاقتك وأدخل الكود هنا: " + verifyUrl : ""}`,
    html: wrapCard(
      `
      <div style="display:inline-block;padding:4px 14px;border-radius:999px;background:rgba(255,200,61,0.16);border:1px solid #ffc83d;color:#ffe28a;font-size:12px;font-weight:700;margin-bottom:8px">🎫 بطاقة كود سرية</div>
      <h2 style="margin:6px 0 8px;color:#ffffff;font-size:22px">أهلًا بك يا ${safeName}!</h2>
      <p style="margin:0 0 18px;color:#b9b3e6;font-size:14px">استخدم الكود التالي لتفعيل حسابك — أو اضغط الزر بالأسفل واخربش البطاقة السحرية:</p>
      <div style="margin:0 auto 18px;max-width:300px;padding:18px 20px;border-radius:16px;background:linear-gradient(135deg,#081533,#23104c);border:2px dashed #00e5ff">
        <div style="font-size:11px;color:#00e5ff;margin-bottom:6px;letter-spacing:1px">YOUR SECRET CODE</div>
        <div style="font-size:34px;font-weight:800;letter-spacing:10px;color:#ffc83d;direction:ltr">${safeCode}</div>
      </div>
      ${safeVerifyUrl ? `<a href="${safeVerifyUrl}" style="display:inline-block;padding:12px 26px;border-radius:999px;background:linear-gradient(135deg,#00e5ff,#7b2cff,#ff2e93);color:#ffffff;text-decoration:none;font-weight:700;font-size:14px">✨ اخربش البطاقة وأدخل الكود</a>` : ""}
      <p style="margin:16px 0 0;font-size:12px;color:#b9b3e6">صلاحية الرمز 15 دقيقة. لو لم تسجّل في Scarf يمكنك تجاهل الرسالة بأمان.</p>
      `,
      iconUrl
    ),
  };
}

export function buildAlertEmail({ title, body = "", url = "", kindLabel = "جديد في Scarf", iconUrl = "" }) {
  const safeTitle = escapeHtml(title);
  const safeBody = escapeHtml(body);
  const safeKind = escapeHtml(kindLabel);
  const safeUrl = /^https?:\/\//i.test(url) ? escapeHtml(url) : "";
  return {
    subject: `🔔 ${kindLabel}: ${title}`,
    text: `${kindLabel}: ${title}\n${body}${url ? "\n" + url : ""}`,
    html: wrapCard(
      `
      <div style="display:inline-block;padding:4px 14px;border-radius:999px;background:rgba(0,229,255,0.16);border:1px solid #00e5ff;color:#9df5ff;font-size:12px;font-weight:700;margin-bottom:10px">⚡ ${safeKind}</div>
      <h2 style="margin:6px 0 10px;color:#ffffff;font-size:22px">${safeTitle}</h2>
      ${safeBody ? `<p style="margin:0 0 20px;color:#b9b3e6;font-size:14px">${safeBody}</p>` : ""}
      ${safeUrl ? `<a href="${safeUrl}" style="display:inline-block;padding:12px 30px;border-radius:999px;background:linear-gradient(135deg,#ff2e93,#7b2cff);color:#ffffff;text-decoration:none;font-weight:700;font-size:14px">▶ شاهد الآن</a>` : ""}
      `,
      iconUrl
    ),
  };
}

export function buildEventEmail({ title, description = "", prize = "", kind = "event", dateLabel = "", url = "", iconUrl = "" }) {
  const isContest = kind === "contest";
  const badge = isContest ? "🏆 مسابقة كبرى من Scarf" : "🎉 حدث وإيفنت حصري";
  const accent = isContest ? "#ffc83d" : "#00e5ff";
  const safeTitle = escapeHtml(title);
  const safeDesc = escapeHtml(description);
  const safePrize = escapeHtml(prize);
  const safeDate = escapeHtml(dateLabel);
  const safeUrl = /^https?:\/\//i.test(url) ? escapeHtml(url) : "";
  return {
    subject: `${isContest ? "🏆 مسابقة جديدة" : "🎉 حدث جديد"} في Scarf: ${title}`,
    text: `${badge}\n${title}\n${description}${prize ? "\nالجائزة: " + prize : ""}${dateLabel ? "\nالموعد: " + dateLabel : ""}${url ? "\nالتفاصيل: " + url : ""}`,
    html: wrapCard(
      `
      <div style="display:inline-block;padding:6px 16px;border-radius:999px;background:rgba(255,200,61,0.16);border:1px solid ${accent};color:${accent};font-size:13px;font-weight:700;margin-bottom:12px">${badge}</div>
      <h1 style="margin:6px 0 10px;color:#ffffff;font-size:24px;line-height:1.35">${safeTitle}</h1>
      ${safeDesc ? `<p style="margin:0 0 16px;color:#d6d0ff;font-size:14px;line-height:1.7">${safeDesc}</p>` : ""}
      ${safePrize ? `<div style="margin:0 auto 14px;max-width:340px;padding:12px 18px;border-radius:14px;background:linear-gradient(135deg,#2a1604,#1d0f3a);border:1px solid #ffc83d"><div style="font-size:11px;color:#ffc83d;font-weight:700">🎁 الجائزة</div><div style="font-size:18px;color:#ffffff;font-weight:800;margin-top:2px">${safePrize}</div></div>` : ""}
      ${safeDate ? `<div style="margin:0 0 18px;font-size:13px;color:#9df5ff">📅 ${safeDate}</div>` : ""}
      ${safeUrl ? `<a href="${safeUrl}" style="display:inline-block;padding:13px 30px;border-radius:999px;background:linear-gradient(135deg,#00e5ff,#7b2cff,#ff2e93);color:#ffffff;text-decoration:none;font-weight:800;font-size:15px">✨ شارك وشاهد التفاصيل</a>` : ""}
      `,
      iconUrl
    ),
  };
}

export async function sendMail({ to, bcc, subject, html, text }, env = process.env, fetchImpl = fetch) {
  // 1) Prefer Gmail SMTP when configured (FREE to send to ANY email without owning a domain!)
  if (isGmailConfigured(env)) {
    const user = String(env.GMAIL_USER).trim();
    const pass = String(env.GMAIL_APP_PASSWORD).replace(/\s+/g, "");
    try {
      const transporter = createTransport({
        service: "gmail",
        auth: { user, pass },
      });
      await transporter.sendMail({
        from: `Scarf Studio <${user}>`,
        to: to ? (Array.isArray(to) ? to.join(",") : to) : user,
        ...(bcc?.length ? { bcc: bcc.join(",") } : {}),
        subject,
        text,
        html,
      });
      return { ok: true, configured: true, provider: "gmail" };
    } catch (err) {
      const raw = String(err?.message || "gmail error").split(pass).join("***").slice(0, 200);
      return { ok: false, configured: true, provider: "gmail", error: raw };
    }
  }

  // 2) Fallback to Resend HTTP API
  const apiKey = String(env.RESEND_API_KEY || "").trim();
  if (!apiKey) {
    return { ok: false, configured: false, error: "No mail provider configured (set GMAIL_USER/GMAIL_APP_PASSWORD or RESEND_API_KEY)" };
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
    const safeErr = raw.split(apiKey).join("***").slice(0, 220);
    const sandboxBlocked = /testing emails|verify a domain|only send testing/i.test(safeErr);
    return { ok: false, configured: true, provider: "resend", sandboxBlocked, error: safeErr || `HTTP ${res.status}` };
  }
  return { ok: true, configured: true, provider: "resend" };
}
