"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

const ICONS = {
  anime: "🎬",
  episode: "▶",
  manga: "📚",
  chapter: "📖",
  news: "📣",
  info: "🔔",
};

export default function NotifBell({ signedIn }) {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);
  const [unread, setUnread] = useState(0);
  const [perm, setPerm] = useState("default");
  const lastId = useRef("");
  const boxRef = useRef(null);

  async function load(fireBrowserAlert = false) {
    try {
      const r = await fetch("/api/notifications", { cache: "no-store" });
      if (!r.ok) return;
      const j = await r.json();
      const list = Array.isArray(j.items) ? j.items : [];
      if (fireBrowserAlert && list[0] && lastId.current && list[0].id !== lastId.current) {
        if (typeof Notification !== "undefined" && Notification.permission === "granted") {
          try {
            new Notification("Scarf — " + list[0].title, {
              body: list[0].body || "",
              icon: "/icons/icon-192.png",
            });
          } catch {}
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
    const id = setInterval(() => load(true), 60000);
    return () => clearInterval(id);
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
    <div className="notif-wrap" ref={boxRef}>
      <button className={"notif-btn" + (unread > 0 ? " has-unread" : "")} onClick={toggle} title="الإشعارات" aria-label="الإشعارات">
        🔔
        {unread > 0 && <span className="notif-badge">{unread > 9 ? "9+" : unread}</span>}
      </button>

      {open && (
        <div className="notif-pop">
          <div className="row" style={{ justifyContent: "space-between", margin: "0 0 8px" }}>
            <b style={{ fontSize: 14 }}>🔔 الإشعارات</b>
            {typeof Notification !== "undefined" && perm === "default" && (
              <button className="btn g s" style={{ fontSize: 11, padding: "2px 8px" }} onClick={enableBrowser}>
                تفعيل التنبيهات
              </button>
            )}
          </div>
          {items.length ? (
            <div className="notif-list">
              {items.map((n) => (
                <Link key={n.id} href={n.link || "/"} className="notif-item" onClick={() => setOpen(false)}>
                  <span style={{ fontSize: 18 }}>{ICONS[n.kind] || "🔔"}</span>
                  <div style={{ minWidth: 0 }}>
                    <b style={{ display: "block", fontSize: 13 }}>{n.title}</b>
                    {n.body && <span className="hint" style={{ display: "block", fontSize: 12 }}>{n.body}</span>}
                    <span className="hint" style={{ fontSize: 11 }}>
                      {new Date(n.createdAt).toLocaleDateString("ar-EG")}
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <p className="hint" style={{ margin: "12px 0", textAlign: "center" }}>
              لا توجد إشعارات بعد.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
