import { setVapidDetails, sendNotification } from "web-push";
import { db } from "./db";
import { buildPushPayload, isPushConfigured } from "./push-utils.mjs";

let configuredKey = "";

function ensureVapid() {
  const pub = String(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || "").trim();
  const priv = String(process.env.VAPID_PRIVATE_KEY || "").trim();
  const subject = String(process.env.VAPID_SUBJECT || "mailto:mhanedeman@gmail.com").trim();
  if (!pub || !priv) return false;
  const sig = pub + ":" + priv;
  if (configuredKey !== sig) {
    setVapidDetails(subject, pub, priv);
    configuredKey = sig;
  }
  return true;
}

export { isPushConfigured };

export async function sendPushToOne(sub, data) {
  if (!ensureVapid()) return { ok: false, configured: false };
  const payload = buildPushPayload(data);
  try {
    await sendNotification(
      { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
      payload,
      { TTL: 86400 }
    );
    return { ok: true, configured: true };
  } catch (err) {
    const code = err?.statusCode;
    if ((code === 404 || code === 410) && db?.pushSubscription?.delete) {
      await db.pushSubscription.delete({ where: { endpoint: sub.endpoint } }).catch(() => {});
    }
    return { ok: false, configured: true, statusCode: code || 0 };
  }
}

export async function sendPushToUsers(userIds = [], data) {
  const ids = [...new Set((userIds || []).filter(Boolean))];
  if (!ids.length || !ensureVapid() || !db?.pushSubscription?.findMany) {
    return { sent: 0, configured: ensureVapid() };
  }
  try {
    const subs = await db.pushSubscription.findMany({ where: { userId: { in: ids } } });
    if (!subs.length) return { sent: 0, total: 0, configured: true };
    const payload = buildPushPayload(data);
    let sent = 0;
    const stale = [];

    for (let i = 0; i < subs.length; i += 25) {
      const batch = subs.slice(i, i + 25);
      await Promise.all(
        batch.map(async (s) => {
          try {
            await sendNotification(
              { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
              payload,
              { TTL: 86400 }
            );
            sent++;
          } catch (err) {
            if (err?.statusCode === 404 || err?.statusCode === 410) {
              stale.push(s.endpoint);
            }
          }
        })
      );
    }

    if (stale.length && db?.pushSubscription?.deleteMany) {
      await db.pushSubscription.deleteMany({ where: { endpoint: { in: stale } } }).catch(() => {});
    }
    return { sent, total: subs.length, removed: stale.length, configured: true };
  } catch (e) {
    console.error("push targeted error", e?.message || e);
    return { sent: 0, configured: true };
  }
}

export async function sendPushBroadcast(data) {
  if (!ensureVapid() || !db?.pushSubscription?.findMany) {
    return { sent: 0, configured: false };
  }
  try {
    const subs = await db.pushSubscription.findMany();
    if (!subs.length) return { sent: 0, total: 0, configured: true };
    const payload = buildPushPayload(data);
    let sent = 0;
    const stale = [];

    for (let i = 0; i < subs.length; i += 25) {
      const batch = subs.slice(i, i + 25);
      await Promise.all(
        batch.map(async (s) => {
          try {
            await sendNotification(
              { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
              payload,
              { TTL: 86400 }
            );
            sent++;
          } catch (err) {
            if (err?.statusCode === 404 || err?.statusCode === 410) {
              stale.push(s.endpoint);
            }
          }
        })
      );
    }

    if (stale.length && db?.pushSubscription?.deleteMany) {
      await db.pushSubscription.deleteMany({ where: { endpoint: { in: stale } } }).catch(() => {});
    }
    return { sent, total: subs.length, removed: stale.length, configured: true };
  } catch (e) {
    console.error("push broadcast error", e?.message || e);
    return { sent: 0, configured: true };
  }
}
