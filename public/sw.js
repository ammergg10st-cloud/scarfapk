// لا نخزّن صفحات HTML أبدًا (حتى لا تظهر نسخة قديمة). نخزّن الملفات الثابتة فقط + إشعارات Push بالخلفية.
const C = "scarf-v6";

self.addEventListener("install", () => self.skipWaiting());

self.addEventListener("message", (e) => {
  if (e.data && e.data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

self.addEventListener("activate", (e) =>
  e.waitUntil(
    caches
      .keys()
      .then((k) => Promise.all(k.filter((x) => x !== C).map((x) => caches.delete(x))))
      .then(() => self.clients.claim())
      .then(() =>
        self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
          clients.forEach((client) => {
            try { client.postMessage({ type: "SW_ACTIVATED", cache: C }); } catch {}
          });
        })
      )
  )
);

self.addEventListener("fetch", (e) => {
  const r = e.request,
    u = new URL(r.url);
  if (r.method !== "GET" || u.origin !== location.origin || r.mode === "navigate" || u.pathname.startsWith("/api/")) return;
  if (!(u.pathname.startsWith("/_next/static/") || u.pathname.startsWith("/icons/") || /\.(png|jpg|jpeg|svg|woff2?)$/.test(u.pathname))) return;
  e.respondWith(
    caches.match(r).then(
      (hit) =>
        hit ||
        fetch(r).then((res) => {
          if (res.ok) {
            const cp = res.clone();
            caches.open(C).then((c) => c.put(r, cp));
          }
          return res;
        })
    )
  );
});

// Background Web Push notifications (shows outside the app/browser like WhatsApp)
self.addEventListener("push", (e) => {
  let data = {};
  try {
    data = e.data ? e.data.json() : {};
  } catch {
    data = { title: "Scarf Studio", body: e.data ? e.data.text() : "إشعار جديد!" };
  }
  const title = data.title || "Scarf Studio";
  const options = {
    body: data.body || "",
    icon: data.icon || "/icons/icon-192.png",
    badge: "/icons/badge-96.png",
    tag: data.tag || "scarf-alert",
    renotify: true,
    dir: "rtl",
    lang: "ar",
    vibrate: [180, 80, 180],
    data: { url: data.url || "/" },
  };
  e.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const targetUrl = e.notification.data?.url || "/";
  e.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
      for (const client of list) {
        if (client.url.startsWith(self.location.origin) && "focus" in client) {
          client.navigate(targetUrl).catch(() => {});
          return client.focus();
        }
      }
      if (self.clients.openWindow) return self.clients.openWindow(targetUrl);
    })
  );
});
