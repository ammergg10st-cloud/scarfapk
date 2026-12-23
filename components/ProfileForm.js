"use client";
import Link from "next/link";
import { useState } from "react";
import { THEMES, FRAMES } from "@/lib/themes";

const squash = (f, w, h, q = 0.82) =>
  new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => {
      const i = new Image();
      i.onload = () => {
        const c = document.createElement("canvas");
        c.width = w;
        c.height = h;
        const srcRatio = i.width / i.height;
        const dstRatio = w / h;
        let sx = 0, sy = 0, sw = i.width, sh = i.height;
        if (srcRatio > dstRatio) { sw = i.height * dstRatio; sx = (i.width - sw) / 2; }
        else { sh = i.width / dstRatio; sy = (i.height - sh) / 2; }
        c.getContext("2d").drawImage(i, sx, sy, sw, sh, 0, 0, w, h);
        res(c.toDataURL("image/jpeg", q));
      };
      i.onerror = rej;
      i.src = r.result;
    };
    r.onerror = rej;
    r.readAsDataURL(f);
  });

function parseSocial(raw) {
  try {
    const j = JSON.parse(raw || "{}");
    return { youtube: j.youtube || "", discord: j.discord || "", instagram: j.instagram || "", telegram: j.telegram || "" };
  } catch {
    return { youtube: "", discord: "", instagram: "", telegram: "" };
  }
}

export default function ProfileForm({ user, tier, roleInfo, stats }) {
  const isStaff = !!roleInfo?.canPanel || !!roleInfo?.isAdmin;
  const isSuper = !!roleInfo?.isAdmin;
  const [f, setF] = useState({
    name: user.name,
    bio: user.bio,
    photo: user.photo,
    banner: user.banner || "",
    adminTitle: user.adminTitle || "",
    statusText: user.statusText || "",
    frameStyle: user.frameStyle || "default",
    theme: user.theme || "default",
    emailAlerts: user.emailAlerts !== false,
  });
  const [soc, setSoc] = useState(() => parseSocial(user.social));
  const [msg, setMsg] = useState("");

  async function save() {
    const payload = { ...f, social: JSON.stringify(soc) };
    const r = await fetch("/api/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const j = await r.json().catch(() => ({}));
    setMsg(r.ok ? "✅ تم حفظ البروفايل بنجاح!" : j.error || "تعذر الحفظ");
    if (r.ok) setTimeout(() => location.reload(), 650);
  }

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    location.href = "/";
  }

  const frameObj = FRAMES[f.frameStyle] || (tier >= 2 ? FRAMES.gold : FRAMES.default);

  return (
    <div style={{ maxWidth: 820, margin: "10px auto" }}>
      {/* Live Profile Preview Header */}
      <div className="box" style={{ padding: 0, overflow: "hidden" }}>
        <div
          style={{
            height: isStaff ? 170 : 100,
            background: f.banner
              ? `url(${f.banner}) center/cover no-repeat`
              : "linear-gradient(125deg,#00e5ff33,#7b2cff55,#ff2e9344)",
            position: "relative",
            borderBottom: "1px solid var(--line)",
          }}
        >
          {isStaff && (
            <div style={{ position: "absolute", bottom: 10, insetInlineEnd: 12, display: "flex", gap: 6 }}>
              <label className="btn g s" style={{ cursor: "pointer" }}>
                🖼 تغيير الغلاف
                <input
                  type="file"
                  accept="image/*"
                  style={{ display: "none" }}
                  onChange={async (e) => e.target.files[0] && setF({ ...f, banner: await squash(e.target.files[0], 960, 300, 0.78) })}
                />
              </label>
              {f.banner && (
                <button className="btn g s" onClick={() => setF({ ...f, banner: "" })}>حذف الغلاف</button>
              )}
            </div>
          )}
        </div>

        <div style={{ padding: "0 18px 18px", marginTop: -46, position: "relative", zIndex: 2 }}>
          <div className="row" style={{ alignItems: "flex-end", gap: 14 }}>
            <div
              className="pav"
              style={{
                width: 98,
                height: 98,
                border: frameObj.style,
                boxShadow: frameObj.shadow,
              }}
            >
              {f.photo ? <img src={f.photo} alt="" /> : (f.name || "S")[0].toUpperCase()}
            </div>
            <div style={{ flex: 1, minWidth: 180, paddingBottom: 4 }}>
              <div className="row" style={{ margin: 0, gap: 8 }}>
                <h2 style={{ margin: 0 }}>{f.name} {tier || isSuper ? "👑" : ""}</h2>
                <span className={"tag" + (isSuper ? " gold" : isStaff ? " ok" : "")}>
                  {f.adminTitle || roleInfo?.label || "عضو"}
                </span>
              </div>
              {f.statusText && <p className="hint" style={{ margin: "2px 0 0", color: "var(--cyan)" }}>● {f.statusText}</p>}
              {f.bio && <p className="hint" style={{ margin: "4px 0 0" }}>{f.bio}</p>}
            </div>
          </div>
          <div className="row" style={{ marginTop: 10 }}>
            <label className="btn g s" style={{ cursor: "pointer" }}>
              📷 تغيير الصورة
              <input
                type="file"
                accept="image/*"
                style={{ display: "none" }}
                onChange={async (e) => e.target.files[0] && setF({ ...f, photo: await squash(e.target.files[0], 240, 240, 0.84) })}
              />
            </label>
            <button className="btn s g" onClick={() => setF({ ...f, photo: "" })}>حذف الصورة</button>
            <span className="hint">{user.email} • {user.emailVerified ? "✔ بريد مؤكد" : "غير مؤكد"}</span>
          </div>
        </div>
      </div>

      {/* Admin Quick Control Dashboard inside Profile */}
      {isStaff && stats && (
        <div className="box" style={{ borderColor: "var(--cyan)" }}>
          <h3 style={{ margin: "0 0 10px" }}>⚡ مركز تحكم الإدارة السريع</h3>
          <div className="feat" style={{ marginTop: 0 }}>
            <div><b style={{ fontSize: 20, color: "var(--cyan)" }}>{stats.anime}</b><span>أنمي</span></div>
            <div><b style={{ fontSize: 20, color: "var(--pink)" }}>{stats.episodes}</b><span>حلقة</span></div>
            <div><b style={{ fontSize: 20, color: "var(--org)" }}>{stats.manga}</b><span>مانجا</span></div>
            <div><b style={{ fontSize: 20, color: "#9df5ff" }}>{stats.users}</b><span>عضو</span></div>
            {isSuper && <div><b style={{ fontSize: 20, color: stats.pendingPay ? "#ff5c7a" : "#9df5ff" }}>{stats.pendingPay}</b><span>طلبات دفع</span></div>}
          </div>
          <div className="row">
            <Link href="/admin?tab=anime" className="btn c s">➕ إضافة أنمي</Link>
            <Link href="/admin?tab=ep" className="btn p s">📤 رفع حلقة</Link>
            <Link href="/admin?tab=manga" className="btn g s">📚 إدارة المانجا</Link>
            <Link href="/admin?tab=music" className="btn g s">🎵 الموسيقى</Link>
            <Link href="/admin?tab=news" className="btn g s">📣 الأخبار</Link>
            {isSuper && <Link href="/admin?tab=ads" className="btn g s">💰 الإعلانات</Link>}
            <Link href="/admin?tab=users" className="btn g s">👥 المستخدمون</Link>
            {isSuper && <Link href="/admin?tab=pay" className="btn g s">💳 الدفع</Link>}
          </div>
        </div>
      )}

      {/* Profile Settings Form */}
      <div className="box">
        <h3 style={{ margin: "0 0 10px" }}>✏ تعديل بيانات الحساب</h3>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(220px,1fr))", gap: 10 }}>
          <div>
            <label className="hint">الاسم</label>
            <input style={{ width: "100%", marginTop: 4 }} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
          </div>
          {isStaff && (
            <>
              <div>
                <label className="hint">لقب / شارة الإدارة (تظهر بجانب اسمك)</label>
                <input style={{ width: "100%", marginTop: 4 }} placeholder="مثال: المؤسس • Founder" value={f.adminTitle} onChange={(e) => setF({ ...f, adminTitle: e.target.value })} />
              </div>
              <div>
                <label className="hint">الحالة الحالية</label>
                <input style={{ width: "100%", marginTop: 4 }} placeholder="مثال: متاح الآن • جاري رفع الحلقات" value={f.statusText} onChange={(e) => setF({ ...f, statusText: e.target.value })} />
              </div>
              <div>
                <label className="hint">إطار الصورة الشخصية</label>
                <select style={{ width: "100%", marginTop: 4 }} value={f.frameStyle} onChange={(e) => setF({ ...f, frameStyle: e.target.value })}>
                  {Object.entries(FRAMES).map(([k, v]) => <option key={k} value={k}>{v.n}</option>)}
                </select>
              </div>
            </>
          )}
        </div>

        <div className="row" style={{ justifyContent: "space-between", margin: "10px 0 0" }}>
          <label className="hint">نبذة عنك</label>
          <span className="hint">{(f.bio || "").length}/300</span>
        </div>
        <textarea style={{ width: "100%", margin: "4px 0 10px" }} rows={3} maxLength={300} placeholder="اكتب نبذة قصيرة عنك…" value={f.bio} onChange={(e) => setF({ ...f, bio: e.target.value })} />

        {isStaff && (
          <>
            <h4 style={{ margin: "10px 0 6px" }}>🔗 روابط التواصل (للإدارة)</h4>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(220px,1fr))", gap: 8, marginBottom: 10 }}>
              <input placeholder="YouTube https://..." value={soc.youtube} onChange={(e) => setSoc({ ...soc, youtube: e.target.value })} />
              <input placeholder="Discord https://..." value={soc.discord} onChange={(e) => setSoc({ ...soc, discord: e.target.value })} />
              <input placeholder="Instagram https://..." value={soc.instagram} onChange={(e) => setSoc({ ...soc, instagram: e.target.value })} />
              <input placeholder="Telegram https://..." value={soc.telegram} onChange={(e) => setSoc({ ...soc, telegram: e.target.value })} />
            </div>
          </>
        )}

        <label className="row" style={{ gap: 8, margin: "10px 0", cursor: "pointer", fontSize: 14 }}>
          <input type="checkbox" checked={!!f.emailAlerts} onChange={(e) => setF({ ...f, emailAlerts: e.target.checked })} />
          <span>🔔 تلقي إشعارات على البريد الإلكتروني عند إضافة محتوى جديد</span>
        </label>

        {isStaff || tier >= 3 ? (
          <label className="hint" style={{ display: "block", marginBottom: 12 }}>
            🎨 ثيم الموقع (كل الثيمات مفتوحة للإدارة){" "}
            <select value={f.theme} onChange={(e) => setF({ ...f, theme: e.target.value })} style={{ marginInlineStart: 8 }}>
              {Object.entries(THEMES).map(([k, t]) => <option key={k} value={k}>{t.n}</option>)}
            </select>
          </label>
        ) : (
          <p className="hint">🔒 ثيمات الألوان الخاصة متاحة ضمن باقة Premium Max.</p>
        )}

        <div className="row">
          <button className="btn c" onClick={save}>💾 حفظ كل التغييرات</button>
          <button className="btn g" onClick={logout}>🚪 تسجيل الخروج</button>
          {msg && <span>{msg}</span>}
        </div>
      </div>
    </div>
  );
}
