import { db } from "./db";
import { buildAlertEmail, isMailConfigured, sendMail } from "./mail.mjs";

const KIND_LABELS = {
  anime: "أنمي جديد",
  episode: "حلقة جديدة",
  manga: "مانجا جديدة",
  chapter: "فصل مانجا جديد",
  news: "خبر جديد",
  info: "إشعار جديد",
};

function siteOrigin() {
  const envUrl = process.env.NEXT_PUBLIC_SITE_URL || "";
  if (/^https?:\/\//i.test(envUrl)) return envUrl.replace(/\/$/, "");
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  if (process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL}`;
  return "";
}

export async function notifyNewContent({ title, body = "", link = "/", kind = "info" }) {
  try {
    if (db?.notification?.create) {
      await db.notification.create({
        data: {
          title: String(title || "تحديث جديد").slice(0, 140),
          body: String(body || "").slice(0, 300),
          link: String(link || "/").slice(0, 200),
          kind: String(kind || "info").slice(0, 30),
        },
      });
    }
  } catch (e) {
    console.error("notify db error", e?.message || e);
  }

  if (!isMailConfigured() || !db?.user?.findMany) return;

  try {
    const users = await db.user.findMany({
      where: { banned: false, emailAlerts: true, emailVerified: true },
      select: { email: true },
    });
    const emails = users.map((u) => u.email).filter(Boolean);
    if (!emails.length) return;

    const origin = siteOrigin();
    const fullUrl = origin ? `${origin}${link.startsWith("/") ? link : "/" + link}` : "";
    const iconUrl = origin ? `${origin}/icons/icon-192.png` : "";
    const mail = buildAlertEmail({
      title,
      body,
      url: fullUrl,
      iconUrl,
      kindLabel: KIND_LABELS[kind] || KIND_LABELS.info,
    });

    // Send in safe BCC batches of 40 so user emails stay private
    for (let i = 0; i < emails.length; i += 40) {
      const batch = emails.slice(i, i + 40);
      await sendMail({ bcc: batch, ...mail }).catch((err) =>
        console.error("notify mail batch error", err?.message || err)
      );
    }
  } catch (e) {
    console.error("notify mail error", e?.message || e);
  }
}
