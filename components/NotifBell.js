"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

const META = {
  anime: { icon: "🎬", label: "أنمي جديد", color: "#00e5ff" },
  episode: { icon: "▶", label: "حلقة جديدة", color: "#ff2e93" },
  manga: { icon: "📚", label: "مانجا جديدة", color: "#a855f7" },
  chapter: { icon: "📖", label: "فصل جديد", color: "#38e0c0" },
  news: { icon: "📣", label: "خبر", color: "#ffc83d" },
  event: { icon: "🎉", label: "حدث وإيفنت", color: "#00e5ff" },
  contest: { icon: "🏆", label: "مسابقة", color: "#ffc83d" },
  work: { icon: "🎨", label: "عمل عضو", color: "#ff2e93" },
  sub_removed: { icon: "⛔", label: "إلغاء الاشتراك", color: "#ff5c7a" },
  sub_expired: { icon: "⌛", label: "انتهاء الاشتراك", color: "#ffc83d" },
  sub_admin: { icon: "👑", label: "إدارة الاشتراكات", color: "#ffc83d" },
  deco_gift: { icon: "🎁", label: "هدية إطار JoJo", color: "#d946ef" },
  info: { icon: "🔔", label: "تنبيه", color: "#00e5ff" },
};

function urlBase64ToUint8Array(base64String) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(base64);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

export default function NotifBell({ signedIn }) {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);
  const [unread, setUnread] = useState(0);
  const [perm, setPerm] = useState("default");
  const [toast, setToast] = useState(null);
  const [removedNotice, setRemovedNotice] = useState("");
  const [pushState, setPushState] = useState("idle"); // idle | ready | on | unconfigured | unsupported | ios-install | busy
  const [pushMsg, setPushMsg] = useState("");
  const [endpoint, setEndpoint] = useState("");
  const [showAsk, setShowAsk] = useState(false);
  const lastId = useRef("");
  const pushOnRef = useRef(false);
  const boxRef = useRef(null);
  const toastTimer = useRef(null);

  function showToast(item) {
    if (!item) return;
    setToast(item);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 6500);
  }

  async function checkPushStatus(autoSync = false) {
    if (typeof window === "undefined") return;
    const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent || "");
    const isStandalone = window.matchMedia?.("(display-mode: standalone)").matches || window.navigator.standalone === true;
    if (isIOS && !isStandalone) {
      setPushState("ios-install");
      return;
    }
    if (!("serviceWorker" in navigator) || !("PushManager" in window) || typeof Notification === "undefined") {
      setPushState("unsupported");
      return;
    }
    setPerm(Notification.permission);
    try {
      const cfg = await fetch("/api/push/public-key", { cache: "no-store" }).then((r) => r.json());
      if (!cfg?.configured || !cfg?.publicKey) {
        setPushState("unconfigured");
        return;
      }
      const reg = await navigator.serviceWorker.register("/sw.js").then(() => navigator.serviceWorker.ready);
      let sub = await reg.pushManager.getSubscription();

      // Auto-subscribe silently whenever the browser already granted permission
      if (!sub && Notification.permission === "granted" && autoSync) {
        sub = await reg.pushManager
          .subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(cfg.publicKey) })
          .catch(() => null);
      }

      if (sub) {
        setEndpoint(sub.endpoint);
        pushOnRef.current = true;
        setPushState("on");
        setShowAsk(false);
        if (autoSync) {
          fetch("/api/push/subscribe", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(sub.toJSON()),
          }).catch(() => {});
        }
      } else {
        setEndpoint("");
        pushOnRef.current = false;
        setPushState("ready");
        if (autoSync && Notification.permission === "default") {
          const until = Number(localStorage.getItem("scarf_push_dismiss") || 0);
          if (Date.now() > until) setShowAsk(true);
        }
      }
    } catch {
      setPushState("ready");
    }
  }

  async function load(fireAlert = false) {
    try {
      const r = await fetch("/api/notifications", { cache: "no-store" });
      if (!r.ok) return;
      const j = await r.json();
      const list = Array.isArray(j.items) ? j.items : [];
      if (fireAlert && list[0] && lastId.current && list[0].id !== lastId.current) {
        if (!list[0].removed) {
          showToast(list[0]);
          if (!pushOnRef.current && typeof Notification !== "undefined" && Notification.permission === "granted") {
            try {
              const reg = await navigator.serviceWorker?.getRegistration();
              if (reg?.showNotification) {
                reg.showNotification("Scarf — " + list[0].title, {
                  body: list[0].body || "",
                  icon: "/icons/icon-192.png",
                  badge: "/icons/badge-96.png",
                  dir: "rtl",
                  lang: "ar",
                  data: { url: list[0].link || "/" },
                });
              } else {
                new Notification("Scarf — " + list[0].title, { body: list[0].body || "", icon: "/icons/icon-192.png" });
              }
            } catch {}
          }
        }
      }
      if (list[0]) lastId.current = list[0].id;
      setItems(list);
      setUnread(Number(j.unread || 0));
    } catch {}
  }

  useEffect(() => {
    if (typeof Notification !== "undefined") setPerm(Notification.permission);
    load(false);
    checkPushStatus(true);
    const id = setInterval(() => load(true), 45000);
    return () => {
      clearInterval(id);
      clearTimeout(toastTimer.current);
    };
  }, []);

  useEffect(() => {
    const onDoc = (e) => {
      if (boxRef.current && !boxRef.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  async function toggle() {
    const next = !open;
    setOpen(next);
    setRemovedNotice("");
    setPushMsg("");
    if (next) {
      await Promise.all([load(false), checkPushStatus()]);
      if (signedIn && unread > 0) {
        setUnread(0);
        fetch("/api/notifications", { method: "POST" }).catch(() => {});
      }
    }
  }

  async function enablePush() {
    setPushMsg("");
    if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
      return setPushMsg("المتصفح لا يدعم إشعارات الخلفية.");
    }
    setPushState("busy");
    try {
      const p = await Notification.requestPermission();
      setPerm(p);
      if (p !== "granted") {
        setPushState("ready");
        setShowAsk(false);
        return setPushMsg("تم رفض إذن الإشعارات — فعّله من إعدادات المتصفح/التطبيق.");
      }
      const cfg = await fetch("/api/push/public-key", { cache: "no-store" }).then((r) => r.json());
      if (!cfg?.configured || !cfg?.publicKey) {
        setPushState("unconfigured");
        return setPushMsg("أضف مفاتيح VAPID في Vercel أولًا.");
      }
      const reg = await navigator.serviceWorker.register("/sw.js").then(() => navigator.serviceWorker.ready);
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(cfg.publicKey),
      });
      const res = await fetch("/api/push/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(sub.toJSON()),
      });
      if (!res.ok) throw new Error("تعذر حفظ الاشتراك");
      setEndpoint(sub.endpoint);
      pushOnRef.current = true;
      setPushState("on");
      setShowAsk(false);
      setPushMsg("✅ تم التفعيل! ستصلك الإشعارات خارج التطبيق مثل واتساب.");
    } catch (e) {
      setPushState("ready");
      setPushMsg(e?.message || "تعذر تفعيل الإشعارات، جرّب لاحقًا.");
    }
  }

  async function disablePush() {
    setPushMsg("");
    try {
      const reg = await navigator.serviceWorker.getRegistration();
      const sub = reg ? await reg.pushManager.getSubscription() : null;
      if (sub) {
        await fetch("/api/push/subscribe", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ endpoint: sub.endpoint }),
        }).catch(() => {});
        await sub.unsubscribe();
      }
      setEndpoint("");
      pushOnRef.current = false;
      setPushState("ready");
      setPushMsg("تم إيقاف إشعارات الهاتف.");
    } catch {}
  }

  async function sendTestPush() {
    setPushMsg("جاري إرسال إشعار تجريبي…");
    try {
      const r = await fetch("/api/push/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ endpoint }),
      });
      const j = await r.json().catch(() => ({}));
      setPushMsg(r.ok ? "✅ أُرسل الإشعار! شوف شريط الإشعارات فوق." : j.error || "تعذر الإرسال");
    } catch {
      setPushMsg("تعذر الاتصال بالسيرفر");
    }
  }

  return (
    <>
      {open && <div className="notif-bg" onClick={() => setOpen(false)} aria-hidden="true" />}

      <div className="notif-wrap" ref={boxRef}>
        <button className={"notif-btn" + (unread > 0 ? " has-unread" : "")} onClick={toggle} title="الإشعارات" aria-label="الإشعارات">
          🔔
          {unread > 0 && <span className="notif-badge">{unread > 9 ? "9+" : unread}</span>}
        </button>

        {open && (
          <div className="notif-pop" role="dialog" aria-label="الإشعارات">
            <div className="notif-head">
              <b style={{ fontSize: 15, color: "var(--cyan)" }}>✦ أحدث التنبيهات</b>
              <button type="button" className="notif-close" onClick={() => setOpen(false)} aria-label="إغلاق">
                ✕
              </button>
            </div>

            {/* External Push Notifications Control Box (like WhatsApp) */}
            <div className="notif-push-box">
              {pushState === "on" ? (
                <>
                  <div className="row" style={{ margin: 0, justifyContent: "space-between" }}>
                    <span className="tag ok">✔ إشعارات الهاتف مفعّلة</span>
                    <button type="button" className="btn g s" style={{ fontSize: 11, padding: "3px 10px" }} onClick={disablePush}>
                      إيقاف
                    </button>
                  </div>
                  <button type="button" className="btn c s" style={{ width: "100%", marginTop: 6 }} onClick={sendTestPush}>
                    🔔 إرسال إشعار تجريبي
                  </button>
                </>
              ) : pushState === "ios-install" ? (
                <p className="hint" style={{ margin: 0, fontSize: 12 }}>
                  🍎 على آيفون: افتح الموقع من <b>Safari</b> ← زر المشاركة <b>⬆</b> ← <b>«إضافة إلى الشاشة الرئيسية»</b> ثم افتحه كتطبيق لتصلك الإشعارات خارجيًا.
                </p>
              ) : pushState === "unconfigured" ? (
                <p className="hint" style={{ margin: 0, fontSize: 12 }}>
                  📲 لإرسال إشعارات الهاتف الخارجية (برا التطبيق زي واتساب)، أضف مفاتيح <code>VAPID</code> في Vercel.
                </p>
              ) : pushState === "unsupported" ? (
                <p className="hint" style={{ margin: 0, fontSize: 12 }}>
                  متصفحك الحالي لا يدعم إشعارات الخلفية — استخدم Chrome أو ثبّت التطبيق.
                </p>
              ) : (
                <button
                  type="button"
                  className="btn c s"
                  style={{ width: "100%" }}
                  disabled={pushState === "busy"}
                  onClick={enablePush}
                >
                  {pushState === "busy" ? "جاري التفعيل…" : "📲 فعّل إشعارات الهاتف (برا التطبيق)"}
                </button>
              )}
              {perm === "denied" && (
                <p className="hint" style={{ margin: "6px 0 0", fontSize: 11, color: "#ff9eb0" }}>
                  الإشعارات محظورة من إعدادات المتصفح — اسمح بها من أيقونة القفل/الإعدادات بجانب الرابط.
                </p>
              )}
              {pushMsg && <p className="hint" style={{ margin: "6px 0 0", fontSize: 12, color: "var(--cyan)" }}>{pushMsg}</p>}
            </div>

            {removedNotice && (
              <div className="notif-removed-msg">
                ℹ️ {removedNotice}
              </div>
            )}

            {items.length ? (
              <div className="notif-list">
                {items.map((n) => {
                  const m = META[n.kind] || META.info;
                  if (n.removed) {
                    return (
                      <button
                        key={n.id}
                        type="button"
                        className="notif-item removed"
                        onClick={() => setRemovedNotice("عذرًا، هذا المحتوى تم حذفه أو إخفاؤه من الإدارة.")}
                      >
                        <span className="notif-ic" style={{ borderColor: "#ff5c7a" }}>🚫</span>
                        <div style={{ minWidth: 0, textAlign: "start" }}>
                          <b style={{ display: "block", fontSize: 12, textDecoration: "line-through", opacity: 0.7 }}>{n.title}</b>
                          <span className="tag bad" style={{ marginTop: 4, fontSize: 10 }}>تم حذف المحتوى أو إخفاؤه</span>
                        </div>
                      </button>
                    );
                  }
                  return (
                    <Link key={n.id} href={n.link || "/"} className="notif-item" onClick={() => setOpen(false)}>
                      <span className="notif-ic" style={{ borderColor: m.color, boxShadow: `0 0 12px ${m.color}44` }}>{m.icon}</span>
                      <div style={{ minWidth: 0 }}>
                        <div style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
                          <span style={{ fontSize: 10, fontWeight: 700, color: m.color }}>{m.label}</span>
                          <span className="hint" style={{ fontSize: 10 }}>{new Date(n.createdAt).toLocaleDateString("ar-EG")}</span>
                        </div>
                        <b style={{ display: "block", fontSize: 13 }}>{n.title}</b>
                        {n.body && <span className="hint" style={{ display: "block", fontSize: 12 }}>{n.body}</span>}
                      </div>
                    </Link>
                  );
                })}
              </div>
            ) : (
              <p className="hint" style={{ margin: "12px 0", textAlign: "center" }}>لا توجد إشعارات بعد.</p>
            )}
          </div>
        )}
      </div>

      {/* Auto 1-tap Push Activation Bar (shows once if permission not yet granted) */}
      {showAsk && !toast && (
        <div className="scarf-toast scarf-ask" role="region" aria-label="تفعيل الإشعارات">
          <div className="scarf-toast-body">
            <span className="scarf-toast-ic">🔔</span>
            <div style={{ flex: 1, minWidth: 0 }}>
              <b style={{ display: "block", fontSize: 13 }}>تفعيل إشعارات Scarf تلقائيًا</b>
              <span className="hint" style={{ display: "block", fontSize: 12 }}>
                توصلك الحلقات والأحداث فور نزولها حتى والتطبيق مقفول!
              </span>
              <div className="row" style={{ margin: "8px 0 0", gap: 6 }}>
                <button type="button" className="btn c s" style={{ padding: "4px 14px", fontSize: 12 }} onClick={enablePush}>
                  📲 تفعيل الآن
                </button>
                <button
                  type="button"
                  className="btn g s"
                  style={{ padding: "4px 10px", fontSize: 12 }}
                  onClick={() => {
                    try { localStorage.setItem("scarf_push_dismiss", String(Date.now() + 7 * 864e5)); } catch {}
                    setShowAsk(false);
                  }}
                >
                  لاحقًا
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Creative Floating Neon Toast Notification */}
      {toast && (
        <div className="scarf-toast" role="status">
          <div className="scarf-toast-body">
            <span className="scarf-toast-ic">{(META[toast.kind] || META.info).icon}</span>
            <div style={{ flex: 1, minWidth: 0 }}>
              <span style={{ fontSize: 11, fontWeight: 700, color: (META[toast.kind] || META.info).color }}>
                {(META[toast.kind] || META.info).label} • الآن
              </span>
              <b style={{ display: "block", fontSize: 13 }}>{toast.title}</b>
              {toast.body && <span className="hint" style={{ display: "block", fontSize: 12 }}>{toast.body}</span>}
              <div className="row" style={{ margin: "6px 0 0", gap: 6 }}>
                <Link href={toast.link || "/"} className="btn c s" style={{ padding: "3px 12px", fontSize: 12 }} onClick={() => setToast(null)}>
                  فتح الآن
                </Link>
                <button className="btn g s" style={{ padding: "3px 10px", fontSize: 12 }} onClick={() => setToast(null)}>
                  إغلاق
                </button>
              </div>
            </div>
          </div>
          <div className="scarf-toast-bar" />
        </div>
      )}
    </>
  );
}
