"use client";
import { useState } from "react";
import { THEMES } from "@/lib/themes";

const squash = (f) =>
  new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => {
      const i = new Image();
      i.onload = () => {
        const k = Math.min(i.width, i.height),
          c = document.createElement("canvas");
        c.width = c.height = 220;
        c.getContext("2d").drawImage(i, (i.width - k) / 2, (i.height - k) / 2, k, k, 0, 0, 220, 220);
        res(c.toDataURL("image/jpeg", 0.82));
      };
      i.onerror = rej;
      i.src = r.result;
    };
    r.onerror = rej;
    r.readAsDataURL(f);
  });

export default function ProfileForm({ user, tier }) {
  const [f, setF] = useState({ name: user.name, bio: user.bio, photo: user.photo, theme: user.theme, emailAlerts: user.emailAlerts !== false });
  const [msg, setMsg] = useState("");

  async function save() {
    const r = await fetch("/api/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(f),
    });
    setMsg(r.ok ? "✅ تم الحفظ" : "تعذر الحفظ");
    if (r.ok) setTimeout(() => location.reload(), 600);
  }

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    location.href = "/";
  }

  return (
    <div className="box" style={{ maxWidth: 540, margin: "12px auto" }}>
      <div className="row" style={{ justifyContent: "space-between" }}>
        <h2 style={{ margin: 0 }}>ملفي الشخصي {tier ? "👑" : ""}</h2>
        {tier > 0 && <span className="tag gold">Premium</span>}
      </div>

      <div className="row" style={{ gap: 14, margin: "14px 0" }}>
        <div className={"pav" + (tier >= 2 ? " g" : "")}>
          {f.photo ? <img src={f.photo} alt="" /> : (f.name || "S")[0].toUpperCase()}
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          <input
            type="file"
            accept="image/*"
            onChange={async (e) => e.target.files[0] && setF({ ...f, photo: await squash(e.target.files[0]) })}
          />
          <span className="hint">تُقصّ وتُصغَّر تلقائيًا.</span>
          <button className="btn s g" style={{ alignSelf: "flex-start" }} onClick={() => setF({ ...f, photo: "" })}>
            حذف الصورة
          </button>
        </div>
      </div>

      <label className="hint">الاسم</label>
      <input
        style={{ width: "100%", margin: "4px 0 10px" }}
        placeholder="الاسم"
        value={f.name}
        onChange={(e) => setF({ ...f, name: e.target.value })}
      />

      <div className="row" style={{ justifyContent: "space-between", margin: 0 }}>
        <label className="hint">نبذة عنك</label>
        <span className="hint">{(f.bio || "").length}/200</span>
      </div>
      <textarea
        style={{ width: "100%", margin: "4px 0 10px" }}
        rows={3}
        maxLength={200}
        placeholder="اكتب نبذة قصيرة عنك…"
        value={f.bio}
        onChange={(e) => setF({ ...f, bio: e.target.value })}
      />

      <label className="row" style={{ gap: 8, margin: "10px 0", cursor: "pointer", fontSize: 14 }}>
        <input
          type="checkbox"
          checked={!!f.emailAlerts}
          onChange={(e) => setF({ ...f, emailAlerts: e.target.checked })}
        />
        <span>🔔 تلقي إشعارات على البريد الإلكتروني عند إضافة أنمي أو حلقة أو مانجا جديدة</span>
      </label>
      <p className="hint" style={{ marginTop: 0 }}>
        حالة البريد ({user.email}): {user.emailVerified ? <span className="tag ok">✔ مؤكد</span> : <span className="tag bad">غير مؤكد</span>}
      </p>

      {tier >= 3 ? (
        <label className="hint" style={{ display: "block", marginBottom: 12 }}>
          ثيم الحساب{" "}
          <select value={f.theme} onChange={(e) => setF({ ...f, theme: e.target.value })} style={{ marginInlineStart: 8 }}>
            {Object.entries(THEMES).map(([k, t]) => (
              <option key={k} value={k}>
                {t.n}
              </option>
            ))}
          </select>
        </label>
      ) : (
        <p className="hint">🔒 ثيمات الألوان الخاصة متاحة ضمن باقة Premium Max.</p>
      )}

      <div className="row">
        <button className="btn p" onClick={save}>
          حفظ التغييرات
        </button>
        <button className="btn g" onClick={logout}>
          تسجيل الخروج
        </button>
        {msg && <span>{msg}</span>}
      </div>
    </div>
  );
}
