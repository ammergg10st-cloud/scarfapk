"use client";
import { useState } from "react";

export default function AuthForm() {
  const [mode, setMode] = useState("login");
  const [f, setF] = useState({ name: "", email: "", password: "", confirm: "" });
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const su = mode === "signup";
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  async function go(e) {
    e?.preventDefault();
    setErr("");
    if (su && f.password !== f.confirm) return setErr("كلمتا المرور غير متطابقتين");
    setBusy(true);
    const r = await fetch("/api/auth/" + mode, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(f),
    });
    const j = await r.json();
    setBusy(false);
    if (!r.ok) return setErr(j.error || "حدث خطأ");
    location.href = "/";
  }

  return (
    <div className="lg-wrap">
      <div className="orb a" />
      <div className="orb b" />
      <form className="lcard" onSubmit={go}>
        <div style={{ textAlign: "center", marginBottom: 14 }}>
          <img src="/icons/icon-192.png" alt="Scarf" style={{ width: 64, borderRadius: "22%", boxShadow: "0 6px 22px #e0245e66" }} />
          <h2 style={{ margin: "8px 0 2px" }}>Scarf Studio</h2>
          <p className="hint" style={{ margin: 0 }}>أصواتنا .. تحيي عالمك المفضل</p>
        </div>

        <div className="row" style={{ justifyContent: "center", marginBottom: 12 }}>
          <button type="button" className={"btn s " + (!su ? "p" : "g")} onClick={() => { setMode("login"); setErr(""); }}>
            تسجيل الدخول
          </button>
          <button type="button" className={"btn s " + (su ? "p" : "g")} onClick={() => { setMode("signup"); setErr(""); }}>
            حساب جديد
          </button>
        </div>

        {su && <input style={{ width: "100%", margin: "6px 0" }} placeholder="الاسم" value={f.name} onChange={set("name")} required />}
        <input style={{ width: "100%", margin: "6px 0" }} type="email" placeholder="البريد الإلكتروني" value={f.email} onChange={set("email")} required />
        <input style={{ width: "100%", margin: "6px 0" }} type="password" placeholder="كلمة المرور" value={f.password} onChange={set("password")} required />
        {su && <input style={{ width: "100%", margin: "6px 0" }} type="password" placeholder="تأكيد كلمة المرور" value={f.confirm} onChange={set("confirm")} required />}
        {err && <p style={{ color: "#ff8a8a", fontSize: 13, margin: "6px 0" }}>{err}</p>}

        <button className="btn p" type="submit" style={{ width: "100%", marginTop: 10 }} disabled={busy}>
          {busy ? "جارٍ الدخول…" : su ? "إنشاء الحساب" : "دخول"}
        </button>
      </form>
    </div>
  );
}
