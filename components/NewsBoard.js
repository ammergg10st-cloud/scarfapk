"use client";
import { useState } from "react";

export default function NewsBoard({ items, admin }) {
  const [t, setT] = useState("");
  const call = async (u, m, b) => {
    await fetch(u, {
      method: m,
      headers: { "Content-Type": "application/json" },
      body: b && JSON.stringify(b),
    });
    location.reload();
  };

  return (
    <div className="box">
      <div className="msgs">
        {items.map((n) => (
          <div className={"m" + (admin ? " mine" : "")} key={n.id}>
            <div className="row" style={{ justifyContent: "space-between", margin: 0, gap: 12 }}>
              <span className="hint" style={{ fontSize: 12 }}>
                👑 إدارة Scarf • {new Date(n.createdAt).toLocaleDateString("ar-EG")}
              </span>
              {admin && (
                <button className="btn s g" onClick={() => call("/api/news?id=" + n.id, "DELETE")}>
                  🗑
                </button>
              )}
            </div>
            <p>{n.text}</p>
          </div>
        ))}
        {!items.length && <p className="hint">لا توجد أخبار بعد.</p>}
      </div>

      {admin && (
        <div className="row" style={{ marginTop: 12, borderTop: "1px solid var(--line)", paddingTop: 12 }}>
          <input
            style={{ flex: 1 }}
            placeholder="اكتب خبرًا للأعضاء…"
            value={t}
            onChange={(e) => setT(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && t.trim() && call("/api/news", "POST", { text: t })}
          />
          <button className="btn p" onClick={() => t.trim() && call("/api/news", "POST", { text: t })}>
            نشر
          </button>
        </div>
      )}
    </div>
  );
}
