// Pure Web Push helpers (zero dependencies so they can be unit-tested directly)

export function isPushConfigured(env = process.env) {
  return Boolean(
    String(env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || "").trim() &&
      String(env.VAPID_PRIVATE_KEY || "").trim()
  );
}

export function validPushSubscription(sub) {
  if (!sub || typeof sub !== "object") return null;
  const endpoint = typeof sub.endpoint === "string" ? sub.endpoint.trim() : "";
  const p256dh = typeof sub.keys?.p256dh === "string" ? sub.keys.p256dh.trim() : "";
  const auth = typeof sub.keys?.auth === "string" ? sub.keys.auth.trim() : "";
  if (!/^https:\/\/[^\s]+/i.test(endpoint) && !/^http:\/\/localhost(:\d+)?\//i.test(endpoint)) {
    return null;
  }
  if (!p256dh || !auth || endpoint.length > 2000 || p256dh.length > 500 || auth.length > 500) {
    return null;
  }
  return { endpoint, p256dh, auth };
}

export function buildPushPayload({ title, body = "", url = "/", kind = "info", tag = "" }) {
  const safeUrl = typeof url === "string" && (url.startsWith("/") || /^https?:\/\//i.test(url)) ? url : "/";
  return JSON.stringify({
    title: String(title || "Scarf Studio").slice(0, 120),
    body: String(body || "").slice(0, 220),
    url: safeUrl,
    kind: String(kind || "info").slice(0, 30),
    tag: String(tag || `scarf-${kind}-${Date.now()}`).slice(0, 80),
    icon: "/icons/icon-192.png",
    badge: "/icons/icon-192.png",
  });
}
