import { db } from "./db";
import { buildEventEmail, isMailConfigured, sendMail } from "./mail.mjs";
import { sendPushBroadcast, sendPushToUsers } from "./push";
import { isAllowedAdminEmail } from "./roles.mjs";

function siteOrigin() {
  const envUrl = process.env.NEXT_PUBLIC_SITE_URL || "";
  if (/^https?:\/\//i.test(envUrl)) return envUrl.replace(/\/$/, "");
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  if (process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL}`;
  return "";
}

// Normal content uploads => IN-APP notification + external Web Push notification (like WhatsApp)
export async function notifyNewContent({ title, body = "", link = "/", kind = "info" }) {
  const safeTitle = String(title || "تحديث جديد").slice(0, 140);
  const safeBody = String(body || "").slice(0, 300);
  const safeLink = String(link || "/").slice(0, 200);
  const safeKind = String(kind || "info").slice(0, 30);

  try {
    if (db?.notification?.create) {
      await db.notification.create({
        data: {
          title: safeTitle,
          body: safeBody,
          link: safeLink,
          kind: safeKind,
        },
      });
    }
  } catch (e) {
    console.error("notify db error", e?.message || e);
  }

  try {
    await sendPushBroadcast({
      title: safeTitle,
      body: safeBody,
      url: safeLink,
      kind: safeKind,
      tag: `scarf-${safeKind}`,
    });
  } catch (e) {
    console.error("notify push error", e?.message || e);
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

// Targeted notification to a specific user (IN-APP + Web Push)
export async function notifyUser({ userId, title, body = "", link = "/", kind = "info" }) {
  if (!userId) return;
  const safeTitle = String(title || "تنبيه جديد").slice(0, 140);
  const safeBody = String(body || "").slice(0, 300);
  const safeLink = String(link || "/").slice(0, 200);
  const safeKind = String(kind || "info").slice(0, 30);

  try {
    if (db?.notification?.create) {
      await db.notification.create({
        data: {
          title: safeTitle,
          body: safeBody,
          link: safeLink,
          kind: safeKind,
          userId: String(userId),
        },
      });
    }
  } catch (e) {
    console.error("notifyUser db error", e?.message || e);
  }

  try {
    await sendPushToUsers([String(userId)], {
      title: safeTitle,
      body: safeBody,
      url: safeLink,
      kind: safeKind,
      tag: `scarf-${safeKind}-${userId}`,
    });
  } catch (e) {
    console.error("notifyUser push error", e?.message || e);
  }
}

// Targeted notification to all Super Admins (IN-APP + Web Push)
export async function notifyAdmins({ title, body = "", link = "/admin?tab=users", kind = "sub_admin", excludeUserId = "" }) {
  if (!db?.user?.findMany) return;
  try {
    const candidates = await db.user.findMany({
      where: { banned: false },
      select: { id: true, email: true },
    });
    const admins = candidates.filter((u) => isAllowedAdminEmail(u.email) && u.id !== excludeUserId);
    if (!admins.length) return;

    const safeTitle = String(title || "تنبيه إدارة").slice(0, 140);
    const safeBody = String(body || "").slice(0, 300);
    const safeLink = String(link || "/admin?tab=users").slice(0, 200);
    const safeKind = String(kind || "sub_admin").slice(0, 30);

    await Promise.all(
      admins.map((a) =>
        db.notification
          .create({
            data: {
              title: safeTitle,
              body: safeBody,
              link: safeLink,
              kind: safeKind,
              userId: a.id,
            },
          })
          .catch((e) => console.error("notifyAdmins db error", e?.message || e))
      )
    );

    await sendPushToUsers(
      admins.map((a) => a.id),
      {
        title: safeTitle,
        body: safeBody,
        url: safeLink,
        kind: safeKind,
        tag: `scarf-${safeKind}`,
      }
    ).catch((e) => console.error("notifyAdmins push error", e?.message || e));
  } catch (e) {
    console.error("notifyAdmins error", e?.message || e);
  }
}

const TIER_NAMES = {
  1: "Lite",
  2: "Plus",
  3: "Max",
  4: "Annual VIP",
};

// Idempotently expire any overdue Premium subscriptions and notify both user & admins once
export async function checkAndExpirePremium() {
  if (!db?.user?.findMany || !db?.user?.updateMany) return 0;
  try {
    const now = new Date();
    const expired = await db.user.findMany({
      where: {
        tier: { gt: 0 },
        premiumUntil: { lte: now },
      },
      select: { id: true, name: true, email: true, tier: true, premiumUntil: true },
      take: 30,
    });
    if (!expired.length) return 0;

    let count = 0;
    for (const u of expired) {
      const res = await db.user.updateMany({
        where: { id: u.id, tier: { gt: 0 }, premiumUntil: { lte: now } },
        data: { tier: 0, premiumUntil: null },
      });
      if (!res?.count) continue;
      count++;
      const planName = TIER_NAMES[u.tier] || `Tier ${u.tier}`;

      await Promise.all([
        notifyUser({
          userId: u.id,
          title: `انتهى اشتراكك في ${planName}`,
          body: "انتهت مدة باقتك في Scarf Premium. جدّد اشتراكك الآن لفتح تحميل الحلقات ومزايا VIP!",
          link: "/premium",
          kind: "sub_expired",
        }),
        notifyAdmins({
          title: `انتهى اشتراك: ${u.name}`,
          body: `انتهت باقة ${planName} للمستخدم ${u.name} (${u.email}).`,
          link: "/admin?tab=users",
          kind: "sub_admin",
        }),
      ]);
    }
    return count;
  } catch (e) {
    console.error("checkAndExpirePremium error", e?.message || e);
    return 0;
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
