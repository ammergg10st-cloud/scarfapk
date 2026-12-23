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
  info: { icon: "🔔", label: "تنبيه", color: "#00e5ff" },
};

export default function NotifBell({ signedIn }) {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);
  const [unread, setUnread] = useState(0);
  const [perm, setPerm] = useState("default");
  const [toast, setToast] = useState(null);
  const [removedNotice, setRemovedNotice] = useState("");
  const lastId = useRef("");
  const boxRef = useRef(null);
  const toastTimer = useRef(null);

  function showToast(item) {
    if (!item) return;
    setToast(item);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 6500);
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
          if (typeof Notification !== "undefined" && Notification.permission === "granted") {
            try {
              new Notification("Scarf — " + list[0].title, {
                body: list[0].body || "",
                icon: "/icons/icon-192.png",
              });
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
    if (next) {
      await load(false);
      if (signedIn && unread > 0) {
        setUnread(0);
        fetch("/api/notifications", { method: "POST" }).catch(() => {});
      }
    }
  }

  async function enableBrowser() {
    if (typeof Notification === "undefined") return;
    const p = await Notification.requestPermission().catch(() => "denied");
    setPerm(p);
  }

  return (
    <>
      <div className="notif-wrap" ref={boxRef}>
        <button className={"notif-btn" + (unread > 0 ? " has-unread" : "")} onClick={toggle} title="الإشعارات" aria-label="الإشعارات">
          🔔
          {unread > 0 && <span className="notif-badge">{unread > 9 ? "9+" : unread}</span>}
        </button>

        {open && (
          <div className="notif-pop">
            <div className="row" style={{ justifyContent: "space-between", margin: "0 0 8px" }}>
              <b style={{ fontSize: 14, color: "var(--cyan)" }}>✦ أحدث التنبيهات</b>
              {typeof Notification !== "undefined" && perm === "default" && (
                <button className="btn g s" style={{ fontSize: 11, padding: "2px 8px" }} onClick={enableBrowser}>
                  تفعيل التنبيه
                </button>
              )}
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
