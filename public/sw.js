// لا نخزّن صفحات HTML أبدًا (كانت تُظهر نسخة قديمة "غير مسجّل"). نخزّن الملفات الثابتة فقط.
const C = "scarf-v2";
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x !== C).map((x) => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener("fetch", (e) => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== "GET" || u.origin !== location.origin || r.mode === "navigate" || u.pathname.startsWith("/api/")) return;
  if (!(u.pathname.startsWith("/_next/static/") || u.pathname.startsWith("/icons/") || /\.(png|jpg|jpeg|svg|woff2?)$/.test(u.pathname))) return;
  e.respondWith(caches.match(r).then((hit) => hit || fetch(r).then((res) => { if (res.ok) { const cp = res.clone(); caches.open(C).then((c) => c.put(r, cp)); } return res; })));
});
