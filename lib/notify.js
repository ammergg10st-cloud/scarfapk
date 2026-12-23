import { db } from "./db";
import { buildEventEmail, isMailConfigured, sendMail } from "./mail.mjs";

function siteOrigin() {
  const envUrl = process.env.NEXT_PUBLIC_SITE_URL || "";
  if (/^https?:\/\//i.test(envUrl)) return envUrl.replace(/\/$/, "");
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  if (process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL}`;
  return "";
}

// Normal content uploads => IN-APP notification ONLY (no email spam!)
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
}

// Events & Competitions => IN-APP notification + creative email broadcast to ALL users!
export async function notifyEventBroadcast({ id, title, description = "", prize = "", kind = "event", startsAt = null, endsAt = null }) {
  const link = `/events#${id || ""}`;
  await notifyNewContent({
    title: `${kind === "contest" ? "🏆 مسابقة جديدة:" : "🎉 حدث جديد:"} ${title}`,
    body: prize ? `الجائزة: ${prize}` : description.slice(0, 140),
    link: "/events",
    kind: kind === "contest" ? "contest" : "event",
  });

  if (!isMailConfigured() || !db?.user?.findMany) {
    return { emailed: 0, configured: false };
  }

  try {
    const users = await db.user.findMany({
      where: { banned: false, emailAlerts: true },
      select: { email: true },
    });
    const emails = users.map((u) => u.email).filter(Boolean);
    if (!emails.length) return { emailed: 0, configured: true };

    const origin = siteOrigin();
    const url = origin ? `${origin}${link}` : "";
    const iconUrl = origin ? `${origin}/icons/icon-192.png` : "";
    const dateLabel = startsAt
      ? `${new Date(startsAt).toLocaleDateString("ar-EG")}${endsAt ? " ← " + new Date(endsAt).toLocaleDateString("ar-EG") : ""}`
      : "";

    const mail = buildEventEmail({ title, description, prize, kind, dateLabel, url, iconUrl });
    let sentCount = 0;
    for (let i = 0; i < emails.length; i += 40) {
      const batch = emails.slice(i, i + 40);
      const res = await sendMail({ bcc: batch, ...mail }).catch((err) => {
        console.error("event mail batch error", err?.message || err);
        return { ok: false };
      });
      if (res?.ok) sentCount += batch.length;
    }
    return { emailed: sentCount, total: emails.length, configured: true };
  } catch (e) {
    console.error("event mail error", e?.message || e);
    return { emailed: 0, configured: true };
  }
}

// Mark notifications pointing to deleted content so clicking them shows a friendly message instead of 404
export async function markNotificationsRemoved(linkPrefixes = []) {
  try {
    if (!db?.notification?.updateMany) return;
    const valid = linkPrefixes.filter(Boolean);
    if (!valid.length) return;
    await db.notification.updateMany({
      where: {
        OR: valid.map((p) => ({ link: { startsWith: p } })),
      },
      data: { removed: true },
    });
  } catch (e) {
    console.error("markNotificationsRemoved error", e?.message || e);
  }
}
