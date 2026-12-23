import assert from "node:assert/strict";
import { buildPushPayload, isPushConfigured, validPushSubscription } from "../lib/push-utils.mjs";

let n = 0;
const t = (name, fn) => { fn(); n++; console.log("✓", name); };

t("isPushConfigured checks both VAPID keys", () => {
  assert.equal(isPushConfigured({}), false);
  assert.equal(isPushConfigured({ NEXT_PUBLIC_VAPID_PUBLIC_KEY: "pub" }), false);
  assert.equal(isPushConfigured({ NEXT_PUBLIC_VAPID_PUBLIC_KEY: "pub", VAPID_PRIVATE_KEY: "priv" }), true);
});

t("validPushSubscription accepts valid HTTPS/localhost push subs and rejects invalid ones", () => {
  const ok = validPushSubscription({
    endpoint: "https://fcm.googleapis.com/fcm/send/abc123",
    keys: { p256dh: "pKey", auth: "aKey" },
  });
  assert.deepEqual(ok, { endpoint: "https://fcm.googleapis.com/fcm/send/abc123", p256dh: "pKey", auth: "aKey" });
  assert.equal(validPushSubscription({ endpoint: "http://evil.com/x", keys: { p256dh: "p", auth: "a" } }), null);
  assert.equal(validPushSubscription({ endpoint: "https://fcm.googleapis.com/x", keys: { p256dh: "" } }), null);
  assert.equal(validPushSubscription(null), null);
});

t("buildPushPayload formats valid JSON notification payload", () => {
  const raw = buildPushPayload({ title: "حلقة جديدة", body: "الموسم 1", url: "/watch/ep1", kind: "episode" });
  const j = JSON.parse(raw);
  assert.equal(j.title, "حلقة جديدة");
  assert.equal(j.body, "الموسم 1");
  assert.equal(j.url, "/watch/ep1");
  assert.equal(j.icon, "/icons/icon-192.png");
  assert.equal(j.badge, "/icons/badge-96.png");
});

console.log(`\nكل اختبارات Push نجحت (${n})`);
